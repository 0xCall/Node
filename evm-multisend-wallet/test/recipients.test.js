"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { expect } = require("chai");
const { ethers } = require("ethers");
const { loadRecipients, totalAmount } = require("../src/recipients");

function tmpCsv(content) {
  const file = path.join(os.tmpdir(), `recipients-${Date.now()}-${Math.random()}.csv`);
  fs.writeFileSync(file, content);
  return file;
}

describe("recipients parser", function () {
  it("parses a CSV with a header row", function () {
    const file = tmpCsv(
      "address,amount\n0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,1.5\n0x70997970C51812dc3A010C7d01b50e0d17dc79C8,2\n",
    );
    const recipients = loadRecipients(file, 18);
    expect(recipients).to.have.length(2);
    expect(recipients[0].amount).to.equal(ethers.parseUnits("1.5", 18));
    expect(totalAmount(recipients)).to.equal(ethers.parseUnits("3.5", 18));
  });

  it("parses a CSV without a header row", function () {
    const file = tmpCsv("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,1\n");
    const recipients = loadRecipients(file, 18);
    expect(recipients).to.have.length(1);
  });

  it("rejects invalid addresses", function () {
    const file = tmpCsv("not-an-address,1\n");
    expect(() => loadRecipients(file, 18)).to.throw(/invalid address/);
  });

  it("rejects duplicate addresses", function () {
    const file = tmpCsv(
      "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,1\n0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,2\n",
    );
    expect(() => loadRecipients(file, 18)).to.throw(/duplicate/);
  });

  it("rejects non-positive amounts", function () {
    const file = tmpCsv("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,0\n");
    expect(() => loadRecipients(file, 18)).to.throw(/greater than 0/);
  });
});
