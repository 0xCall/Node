"use strict";

const fs = require("fs");
const path = require("path");
const { parse } = require("csv-parse/sync");
const { ethers } = require("ethers");

/**
 * Load and validate a list of recipients from a CSV file.
 *
 * The CSV must have two columns: `address` and `amount`. A header row is
 * optional. `amount` is expressed in human units (e.g. "1.5"), not wei.
 *
 * @param {string} filePath path to the CSV file
 * @param {number} decimals token/native decimals used to parse amounts
 * @returns {{ address: string, amount: bigint, raw: string }[]}
 */
function loadRecipients(filePath, decimals) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`CSV file not found: ${resolved}`);
  }

  const content = fs.readFileSync(resolved, "utf8");
  const rows = parse(content, {
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
  });

  if (rows.length === 0) {
    throw new Error("CSV file is empty");
  }

  // Detect and drop an optional header row.
  const first = rows[0].map((c) => String(c).toLowerCase());
  let startIndex = 0;
  if (first[0] === "address" || first.includes("amount")) {
    startIndex = 1;
  }

  const recipients = [];
  const seen = new Set();

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 1;
    const address = String(row[0] || "").trim();
    const amountStr = String(row[1] || "").trim();

    if (!address && !amountStr) continue; // blank line

    if (!ethers.isAddress(address)) {
      throw new Error(`Line ${lineNo}: invalid address "${address}"`);
    }
    if (!amountStr) {
      throw new Error(`Line ${lineNo}: missing amount for ${address}`);
    }

    let amount;
    try {
      amount = ethers.parseUnits(amountStr, decimals);
    } catch {
      throw new Error(`Line ${lineNo}: invalid amount "${amountStr}"`);
    }
    if (amount <= 0n) {
      throw new Error(`Line ${lineNo}: amount must be greater than 0 (${amountStr})`);
    }

    const key = ethers.getAddress(address);
    if (seen.has(key)) {
      throw new Error(`Line ${lineNo}: duplicate address ${key}`);
    }
    seen.add(key);

    recipients.push({ address: key, amount, raw: amountStr });
  }

  if (recipients.length === 0) {
    throw new Error("No valid recipients found in CSV");
  }

  return recipients;
}

/**
 * Sum the amounts of a list of recipients.
 * @param {{ amount: bigint }[]} recipients
 * @returns {bigint}
 */
function totalAmount(recipients) {
  return recipients.reduce((acc, r) => acc + r.amount, 0n);
}

module.exports = { loadRecipients, totalAmount };
