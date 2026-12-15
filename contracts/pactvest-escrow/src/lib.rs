#![no_std]
//! Pactvest milestone escrow on Soroban.
//! Client deposits a Stellar Asset Contract token (testnet USDC or native XLM).
//! Only the client can release to the freelancer or refund a milestone.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, BytesN, Env,
    Symbol, Vec,
};

const MAX_MILESTONES: u32 = 10;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    BadFreelancer = 1,
    BadMilestones = 2,
    ZeroAmount = 3,
    UnknownPact = 4,
    NotClient = 5,
    BadStatus = 6,
    BadIndex = 7,
}

/// 1 funded, 3 released, 4 refunded (submit/dispute stay off-chain in the app).
pub const STATUS_FUNDED: u32 = 1;
pub const STATUS_RELEASED: u32 = 3;
pub const STATUS_REFUNDED: u32 = 4;

#[contracttype]
#[derive(Clone)]
pub struct Pact {
    pub client: Address,
    pub freelancer: Address,
    pub token: Address,
    pub terms_hash: BytesN<32>,
    pub amounts: Vec<i128>,
    pub statuses: Vec<u32>,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    NextId,
    Pact(u64),
}

#[contract]
pub struct PactvestEscrow;

#[contractimpl]
impl PactvestEscrow {
    /// Lock every milestone amount from `client` into this contract. Returns on-chain pact id.
    pub fn create_and_fund(
        env: Env,
        client: Address,
        freelancer: Address,
        token: Address,
        amounts: Vec<i128>,
        terms_hash: BytesN<32>,
    ) -> Result<u64, Error> {
        client.require_auth();
        if client == freelancer {
            return Err(Error::BadFreelancer);
        }
        let len = amounts.len();
        if len == 0 || len > MAX_MILESTONES {
            return Err(Error::BadMilestones);
        }

        let mut total: i128 = 0;
        let mut statuses: Vec<u32> = Vec::new(&env);
        for amount in amounts.iter() {
            if amount <= 0 {
                return Err(Error::ZeroAmount);
            }
            total = total.checked_add(amount).ok_or(Error::ZeroAmount)?;
            statuses.push_back(STATUS_FUNDED);
        }

        token::Client::new(&env, &token).transfer(&client, &env.current_contract_address(), &total);

        let pact_id = next_id(&env);
        let pact = Pact {
            client: client.clone(),
            freelancer: freelancer.clone(),
            token: token.clone(),
            terms_hash: terms_hash.clone(),
            amounts: amounts.clone(),
            statuses,
        };
        env.storage().persistent().set(&DataKey::Pact(pact_id), &pact);
        bump_pact(&env, pact_id);

        env.events().publish(
            (symbol_short!("created"), pact_id),
            (client, freelancer, total),
        );
        Ok(pact_id)
    }

    /// Client sends a funded milestone to the freelancer.
    pub fn release(env: Env, client: Address, pact_id: u64, index: u32) -> Result<(), Error> {
        client.require_auth();
        let mut pact = load_pact(&env, pact_id)?;
        if pact.client != client {
            return Err(Error::NotClient);
        }
        let amount = amount_at(&pact, index)?;
        let status = status_at(&pact, index)?;
        if status != STATUS_FUNDED {
            return Err(Error::BadStatus);
        }

        token::Client::new(&env, &pact.token).transfer(
            &env.current_contract_address(),
            &pact.freelancer,
            &amount,
        );
        set_status(&env, &mut pact, index, STATUS_RELEASED);
        env.storage().persistent().set(&DataKey::Pact(pact_id), &pact);
        bump_pact(&env, pact_id);

        env.events().publish(
            (Symbol::new(&env, "released"), pact_id, index),
            (pact.freelancer, amount),
        );
        Ok(())
    }

    /// Client returns a funded milestone to themselves.
    pub fn refund(env: Env, client: Address, pact_id: u64, index: u32) -> Result<(), Error> {
        client.require_auth();
        let mut pact = load_pact(&env, pact_id)?;
        if pact.client != client {
            return Err(Error::NotClient);
        }
        let amount = amount_at(&pact, index)?;
        let status = status_at(&pact, index)?;
        if status != STATUS_FUNDED {
            return Err(Error::BadStatus);
        }

        token::Client::new(&env, &pact.token).transfer(
            &env.current_contract_address(),
            &pact.client,
            &amount,
        );
        set_status(&env, &mut pact, index, STATUS_REFUNDED);
        env.storage().persistent().set(&DataKey::Pact(pact_id), &pact);
        bump_pact(&env, pact_id);

        env.events()
            .publish((Symbol::new(&env, "refunded"), pact_id, index), amount);
        Ok(())
    }

    pub fn get_pact(env: Env, pact_id: u64) -> Result<Pact, Error> {
        load_pact(&env, pact_id)
    }

    pub fn next_pact_id(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(1u64)
    }
}

fn next_id(env: &Env) -> u64 {
    let id: u64 = env
        .storage()
        .instance()
        .get(&DataKey::NextId)
        .unwrap_or(1u64);
    env.storage().instance().set(&DataKey::NextId, &(id + 1));
    env.storage()
        .instance()
        .extend_ttl(100_000, 100_000);
    id
}

fn load_pact(env: &Env, pact_id: u64) -> Result<Pact, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Pact(pact_id))
        .ok_or(Error::UnknownPact)
}

fn bump_pact(env: &Env, pact_id: u64) {
    env.storage()
        .persistent()
        .extend_ttl(&DataKey::Pact(pact_id), 100_000, 100_000);
}

fn amount_at(pact: &Pact, index: u32) -> Result<i128, Error> {
    if index >= pact.amounts.len() {
        return Err(Error::BadIndex);
    }
    Ok(pact.amounts.get(index).unwrap())
}

fn status_at(pact: &Pact, index: u32) -> Result<u32, Error> {
    if index >= pact.statuses.len() {
        return Err(Error::BadIndex);
    }
    Ok(pact.statuses.get(index).unwrap())
}

fn set_status(env: &Env, pact: &mut Pact, index: u32, status: u32) {
    let mut next: Vec<u32> = Vec::new(env);
    for i in 0..pact.statuses.len() {
        if i == index {
            next.push_back(status);
        } else {
            next.push_back(pact.statuses.get(i).unwrap());
        }
    }
    pact.statuses = next;
}
