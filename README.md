# BridgeStellar

Delivery-protected USDC payments for African SME trade, built on [Trustless Work](https://docs.trustlesswork.com) escrow on Stellar.

Buyer creates and funds an escrow → seller marks delivery → buyer approves and releases. Either side can dispute to a third-party resolver.

**Status:** testnet prototype. It type-checks and builds; the flow has not yet been run end to end. No users or mainnet deployment yet.

## Run
    cp .env.example .env   # add a Trustless Work testnet API key
    npm ci && npm run dev

You need Freighter on Testnet. Every role address needs a USDC trustline; the buyer needs testnet USDC.
The API key is bundled into the browser app: use a testnet key only, and move it behind a server before mainnet.

See [docs/SCF.md](docs/SCF.md) for the funding plan.
