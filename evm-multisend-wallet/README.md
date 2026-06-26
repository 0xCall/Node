# evm-multisend-wallet

Batch-send **native coin** (ETH / BNB / MATIC / …) and **ERC-20 tokens** to many
EVM addresses from a simple CSV file.

It ships two complementary tools:

1. **CLI** (`ethers.js`) — sends one transaction per recipient. No contract
   needed; works on any EVM chain via an RPC URL.
2. **`Disperse` smart contract** (Solidity + Hardhat) — sends to *all*
   recipients in a **single transaction**, saving a lot of gas for large lists.

> ⚠️ **Security**: this tool moves real funds. Always test on a testnet first,
> use `--dry-run` to preview, and never commit your private key. Your `.env` is
> git-ignored by default.

---

## Features

- Send native coin or any ERC-20 to many addresses from a CSV.
- Single-transaction batch sends via the `Disperse` contract (gas efficient).
- `--dry-run` mode to validate the CSV and preview totals without sending.
- Input validation: checksums addresses, rejects duplicates, bad amounts, and
  empty rows; reports the offending line number.
- Balance / allowance checks before sending.
- Multi-chain: just point `--rpc` (or `RPC_URL`) at any EVM endpoint.

---

## Project layout

```
evm-multisend-wallet/
├── contracts/
│   ├── Disperse.sol          # gas-saving batch-transfer contract
│   └── mocks/MockERC20.sol   # test-only ERC-20
├── scripts/deploy.js         # deploy the Disperse contract
├── src/
│   ├── cli.js                # command-line entry point
│   ├── sender.js             # send / disperse logic
│   ├── recipients.js         # CSV parsing & validation
│   ├── erc20.js              # ERC-20 helpers
│   ├── disperse.js           # Disperse contract ABI helper
│   └── config.js             # env / option resolution
├── test/                     # Hardhat + parser tests
├── data/recipients.example.csv
├── hardhat.config.js
└── .env.example
```

---

## Setup

Requires **Node.js 18+**.

```bash
cd evm-multisend-wallet
npm install
cp .env.example .env   # then edit .env
```

`.env` values:

| Variable           | Description                                              |
| ------------------ | -------------------------------------------------------- |
| `PRIVATE_KEY`      | Sender wallet private key (with or without `0x`).        |
| `RPC_URL`          | RPC endpoint of the target chain.                        |
| `CHAIN_ID`         | (optional) explicit chain id, otherwise auto-detected.   |
| `DISPERSE_ADDRESS` | (optional) deployed Disperse contract for `disperse-*`.  |

---

## CSV format

Two columns — `address` and `amount`. The header row is optional. Amounts are
in **human units** (e.g. `1.5`), not wei.

```csv
address,amount
0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,0.01
0x70997970C51812dc3A010C7d01b50e0d17dc79C8,0.02
```

See [`data/recipients.example.csv`](data/recipients.example.csv).

---

## CLI usage

```bash
# Always preview first:
node src/cli.js native --csv data/recipients.example.csv --dry-run

# Send native coin (one tx per recipient)
node src/cli.js native --csv data/recipients.csv

# Send an ERC-20 token (one transfer per recipient)
node src/cli.js token --token 0xTokenAddress --csv data/recipients.csv

# Single-tx native batch via the Disperse contract
node src/cli.js disperse-native --csv data/recipients.csv

# Single-tx ERC-20 batch via the Disperse contract (auto-approves)
node src/cli.js disperse-token --token 0xTokenAddress --csv data/recipients.csv
```

Common options (all commands):

| Option                  | Description                              |
| ----------------------- | ---------------------------------------- |
| `-f, --csv <path>`      | CSV file of recipients (required).       |
| `-r, --rpc <url>`       | RPC endpoint (overrides `RPC_URL`).      |
| `-k, --private-key <k>` | Private key (overrides `PRIVATE_KEY`).   |
| `-c, --chain-id <id>`   | Explicit chain id.                       |
| `-d, --dry-run`         | Validate & preview, do not send.         |

`token` / `disperse-token` also take `-t, --token <address>`. The `disperse-*`
commands accept `--disperse <address>` (overrides `DISPERSE_ADDRESS`).

You can also run via npm: `npm run send -- native --csv ... --dry-run`.

---

## Smart contract

`Disperse.sol` exposes three functions:

- `disperseEther(address[] recipients, uint256[] values)` — payable; refunds any
  leftover to the sender.
- `disperseToken(IERC20 token, address[] recipients, uint256[] values)` — pulls
  the total once, then forwards (one approval, one tx).
- `disperseTokenSimple(IERC20 token, address[] recipients, uint256[] values)` —
  transfers straight from the caller; cheaper for short lists.

### Compile, test, deploy

```bash
npm run compile
npm test

# Deploy to the network configured in .env
npx hardhat run scripts/deploy.js --network custom
```

After deploying, set `DISPERSE_ADDRESS` in `.env` to use the `disperse-*`
commands.

---

## Disclaimer

This software is provided "as is", without warranty of any kind. You are solely
responsible for the funds and keys you use with it. Audit the code and test on a
testnet before using it on mainnet.

## License

[MIT](LICENSE)
