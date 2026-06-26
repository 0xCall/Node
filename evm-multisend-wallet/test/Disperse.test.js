"use strict";

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Disperse", function () {
  let disperse, token, a, b, c;

  beforeEach(async function () {
    [, a, b, c] = await ethers.getSigners();

    const Disperse = await ethers.getContractFactory("Disperse");
    disperse = await Disperse.deploy();
    await disperse.waitForDeployment();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    token = await MockERC20.deploy("Mock Token", "MOCK", ethers.parseEther("1000000"));
    await token.waitForDeployment();
  });

  describe("disperseEther", function () {
    it("sends native coin to every recipient", async function () {
      const recipients = [a.address, b.address, c.address];
      const values = [ethers.parseEther("1"), ethers.parseEther("2"), ethers.parseEther("3")];
      const total = values.reduce((acc, v) => acc + v, 0n);

      await expect(
        disperse.disperseEther(recipients, values, { value: total }),
      ).to.changeEtherBalances([a, b, c], values);
    });

    it("refunds leftover ether to the sender", async function () {
      const recipients = [a.address];
      const values = [ethers.parseEther("1")];
      // Over-send by 0.5 ETH; the extra should be refunded (minus gas).
      await expect(
        disperse.disperseEther(recipients, values, { value: ethers.parseEther("1.5") }),
      ).to.changeEtherBalance(a, ethers.parseEther("1"));
    });

    it("reverts on length mismatch", async function () {
      await expect(
        disperse.disperseEther([a.address, b.address], [1], { value: 1 }),
      ).to.be.revertedWith("length mismatch");
    });
  });

  describe("disperseToken", function () {
    it("sends tokens to every recipient after approval", async function () {
      const recipients = [a.address, b.address, c.address];
      const values = [
        ethers.parseEther("10"),
        ethers.parseEther("20"),
        ethers.parseEther("30"),
      ];
      const total = values.reduce((acc, v) => acc + v, 0n);

      await token.approve(await disperse.getAddress(), total);
      await disperse.disperseToken(await token.getAddress(), recipients, values);

      expect(await token.balanceOf(a.address)).to.equal(values[0]);
      expect(await token.balanceOf(b.address)).to.equal(values[1]);
      expect(await token.balanceOf(c.address)).to.equal(values[2]);
    });

    it("reverts without sufficient allowance", async function () {
      await expect(
        disperse.disperseToken(await token.getAddress(), [a.address], [ethers.parseEther("1")]),
      ).to.be.revertedWith("insufficient allowance");
    });
  });

  describe("disperseTokenSimple", function () {
    it("sends tokens directly from the caller", async function () {
      const recipients = [a.address, b.address];
      const values = [ethers.parseEther("5"), ethers.parseEther("7")];
      const total = values.reduce((acc, v) => acc + v, 0n);

      await token.approve(await disperse.getAddress(), total);
      await disperse.disperseTokenSimple(await token.getAddress(), recipients, values);

      expect(await token.balanceOf(a.address)).to.equal(values[0]);
      expect(await token.balanceOf(b.address)).to.equal(values[1]);
    });
  });
});
