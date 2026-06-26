"use strict";

const { ethers } = require("ethers");
const { resolveConfig } = require("./config");
const { loadRecipients, totalAmount } = require("./recipients");
const { getToken, getTokenMeta } = require("./erc20");
const { getDisperse } = require("./disperse");

function buildProvider(rpcUrl, chainId) {
  return chainId
    ? new ethers.JsonRpcProvider(rpcUrl, chainId)
    : new ethers.JsonRpcProvider(rpcUrl);
}

function logHeader(title) {
  console.log(`\n=== ${title} ===`);
}

function printPlan(recipients, symbol, decimals) {
  console.log(`Recipients : ${recipients.length}`);
  for (const r of recipients) {
    console.log(`  ${r.address}  ${ethers.formatUnits(r.amount, decimals)} ${symbol}`);
  }
  console.log(`Total      : ${ethers.formatUnits(totalAmount(recipients), decimals)} ${symbol}`);
}

/**
 * Send native coin to each recipient with one transaction per recipient.
 */
async function sendNative(opts) {
  const cfg = resolveConfig(opts, { privateKey: !opts.dryRun });
  const provider = buildProvider(cfg.rpcUrl, cfg.chainId);
  const recipients = loadRecipients(opts.csv, 18);
  const total = totalAmount(recipients);

  logHeader("Native multi-send (one tx per recipient)");
  printPlan(recipients, "(native)", 18);

  if (opts.dryRun) {
    console.log("\n[dry-run] No transactions were sent.");
    return { dryRun: true, count: recipients.length, total };
  }

  const wallet = new ethers.Wallet(cfg.privateKey, provider);
  const balance = await provider.getBalance(wallet.address);
  console.log(`\nSender     : ${wallet.address}`);
  console.log(`Balance    : ${ethers.formatEther(balance)}`);
  if (balance < total) {
    throw new Error(
      `Insufficient balance: have ${ethers.formatEther(balance)}, need at least ${ethers.formatEther(total)} (plus gas)`,
    );
  }

  const hashes = [];
  for (const r of recipients) {
    const tx = await wallet.sendTransaction({ to: r.address, value: r.amount });
    console.log(`  -> ${r.address}  ${ethers.formatEther(r.amount)}  tx: ${tx.hash}`);
    await tx.wait();
    hashes.push(tx.hash);
  }
  console.log(`\nDone. ${hashes.length} transfers completed.`);
  return { dryRun: false, hashes };
}

/**
 * Send an ERC-20 token to each recipient with one transfer per recipient.
 */
async function sendToken(opts) {
  if (!opts.token) throw new Error("Missing --token <address>");
  const cfg = resolveConfig(opts, { privateKey: !opts.dryRun });
  const provider = buildProvider(cfg.rpcUrl, cfg.chainId);

  const readToken = getToken(opts.token, provider);
  const meta = await getTokenMeta(readToken);
  const recipients = loadRecipients(opts.csv, meta.decimals);
  const total = totalAmount(recipients);

  logHeader(`ERC-20 multi-send: ${meta.name} (${meta.symbol})`);
  printPlan(recipients, meta.symbol, meta.decimals);

  if (opts.dryRun) {
    console.log("\n[dry-run] No transactions were sent.");
    return { dryRun: true, count: recipients.length, total };
  }

  const wallet = new ethers.Wallet(cfg.privateKey, provider);
  const token = getToken(opts.token, wallet);
  const balance = await token.balanceOf(wallet.address);
  console.log(`\nSender     : ${wallet.address}`);
  console.log(`Balance    : ${ethers.formatUnits(balance, meta.decimals)} ${meta.symbol}`);
  if (balance < total) {
    throw new Error(
      `Insufficient token balance: have ${ethers.formatUnits(balance, meta.decimals)}, need ${ethers.formatUnits(total, meta.decimals)} ${meta.symbol}`,
    );
  }

  const hashes = [];
  for (const r of recipients) {
    const tx = await token.transfer(r.address, r.amount);
    console.log(`  -> ${r.address}  ${ethers.formatUnits(r.amount, meta.decimals)} ${meta.symbol}  tx: ${tx.hash}`);
    await tx.wait();
    hashes.push(tx.hash);
  }
  console.log(`\nDone. ${hashes.length} transfers completed.`);
  return { dryRun: false, hashes };
}

/**
 * Send native coin to all recipients in a single tx via the Disperse contract.
 */
async function disperseNative(opts) {
  const cfg = resolveConfig(opts, { privateKey: !opts.dryRun, disperseAddress: true });
  const provider = buildProvider(cfg.rpcUrl, cfg.chainId);
  const recipients = loadRecipients(opts.csv, 18);
  const total = totalAmount(recipients);

  logHeader("Native multi-send via Disperse (single tx)");
  console.log(`Disperse   : ${cfg.disperseAddress}`);
  printPlan(recipients, "(native)", 18);

  if (opts.dryRun) {
    console.log("\n[dry-run] No transactions were sent.");
    return { dryRun: true, count: recipients.length, total };
  }

  const wallet = new ethers.Wallet(cfg.privateKey, provider);
  const disperse = getDisperse(cfg.disperseAddress, wallet);
  const addresses = recipients.map((r) => r.address);
  const values = recipients.map((r) => r.amount);

  const tx = await disperse.disperseEther(addresses, values, { value: total });
  console.log(`\ntx: ${tx.hash}`);
  await tx.wait();
  console.log(`Done. Dispersed to ${recipients.length} recipients in one tx.`);
  return { dryRun: false, hash: tx.hash };
}

/**
 * Send an ERC-20 token to all recipients in a single tx via the Disperse
 * contract. Approves the contract first if the allowance is insufficient.
 */
async function disperseToken(opts) {
  if (!opts.token) throw new Error("Missing --token <address>");
  const cfg = resolveConfig(opts, { privateKey: !opts.dryRun, disperseAddress: true });
  const provider = buildProvider(cfg.rpcUrl, cfg.chainId);

  const readToken = getToken(opts.token, provider);
  const meta = await getTokenMeta(readToken);
  const recipients = loadRecipients(opts.csv, meta.decimals);
  const total = totalAmount(recipients);

  logHeader(`ERC-20 multi-send via Disperse (single tx): ${meta.symbol}`);
  console.log(`Disperse   : ${cfg.disperseAddress}`);
  printPlan(recipients, meta.symbol, meta.decimals);

  if (opts.dryRun) {
    console.log("\n[dry-run] No transactions were sent.");
    return { dryRun: true, count: recipients.length, total };
  }

  const wallet = new ethers.Wallet(cfg.privateKey, provider);
  const token = getToken(opts.token, wallet);
  const disperse = getDisperse(cfg.disperseAddress, wallet);

  const allowance = await token.allowance(wallet.address, cfg.disperseAddress);
  if (allowance < total) {
    console.log(`\nApproving ${ethers.formatUnits(total, meta.decimals)} ${meta.symbol} ...`);
    const approveTx = await token.approve(cfg.disperseAddress, total);
    console.log(`approve tx: ${approveTx.hash}`);
    await approveTx.wait();
  }

  const addresses = recipients.map((r) => r.address);
  const values = recipients.map((r) => r.amount);
  const tx = await disperse.disperseToken(opts.token, addresses, values);
  console.log(`\ntx: ${tx.hash}`);
  await tx.wait();
  console.log(`Done. Dispersed to ${recipients.length} recipients in one tx.`);
  return { dryRun: false, hash: tx.hash };
}

module.exports = {
  sendNative,
  sendToken,
  disperseNative,
  disperseToken,
  buildProvider,
};
