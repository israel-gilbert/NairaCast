/* NairaCast web demo — SIMULATED market.
 *
 * What is real here: the market question, the resolution source, the
 * countdown, the wallet-connect attempt (Phantom / Solflare, if installed),
 * and the trade/claim flow shape.
 *
 * What is SIMULATED: prices, pool, balances and trades. Pricing is a simple
 * constant-product toy (yesReserve * noReserve = k) for feel — it is NOT the
 * pm-AMM curve. No transaction is sent, no USDC moves. Live devnet trading
 * runs from the Node scripts in this repo (src/ + `npm run trade`), which
 * call the real pm-AMM SDK. Do not present demo trades as on-chain volume.
 */
(function () {
  "use strict";

  var STORE_KEY = "nairacast-demo-v1";
  var FEE = 0.02; // 2% on the USDC leg, as on the pm-AMM
  var END = new Date("2026-12-08T00:00:00+01:00").getTime();
  var MUSDC_MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ";
  var DEVNET_RPC = "https://api.devnet.solana.com";

  function defaultState() {
    return {
      balance: 1000, // demo mUSDC — mirrors the devnet faucet amount
      yesTokens: 0,
      noTokens: 0,
      yesReserve: 250, // starting liquidity: $250 seeded at 50%
      noReserve: 250,
      volume: 0,
      resolved: null, // null | "yes" | "no"  (demo-only resolution)
      claimed: false,
    };
  }

  var state = defaultState();
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved && typeof saved.balance === "number") state = saved;
  } catch (e) { /* fresh demo */ }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function $(id) { return document.getElementById(id); }

  function yesPrice() {
    return state.noReserve / (state.yesReserve + state.noReserve);
  }
  function noPrice() { return 1 - yesPrice(); }

  // Constant-product toy quote, following the real mint-and-swap flow:
  // paying x USDC mints x YES + x NO, then the NO leg is swapped into the
  // pool for YES (or vice versa). So a buyer gets the minted leg PLUS the
  // swap output — at 50/50, 5 mUSDC (less 2% fee) buys ~9.7 YES, not ~4.8.
  function quoteYes(usdc) {
    if (!(usdc > 0)) return 0;
    var paid = usdc * (1 - FEE);
    var k = state.yesReserve * state.noReserve;
    var newNo = state.noReserve + paid;
    return paid + Math.max(0, state.yesReserve - k / newNo);
  }
  function quoteNo(usdc) {
    if (!(usdc > 0)) return 0;
    var paid = usdc * (1 - FEE);
    var k = state.yesReserve * state.noReserve;
    var newYes = state.yesReserve + paid;
    return paid + Math.max(0, state.noReserve - k / newYes);
  }

  function fmt(n, dp) { return Number(n).toFixed(dp === undefined ? 2 : dp); }
  function money(n) { return "$" + fmt(n); }

  function render() {
    var yp = yesPrice();
    var np = noPrice();
    $("yesPrice").textContent = Math.round(yp * 100) + "¢";
    $("noPrice").textContent = Math.round(np * 100) + "¢";
    $("yesOdds").textContent = Math.round(yp * 100) + "% chance";
    $("noOdds").textContent = Math.round(np * 100) + "% chance";
    $("poolSize").textContent = fmt(state.yesReserve + state.noReserve, 0) + " tokens";
    $("volume").textContent = money(state.volume);
    $("demoBalance").textContent = fmt(state.balance) + " mUSDC";
    $("holdYes").textContent = fmt(state.yesTokens);
    $("holdNo").textContent = fmt(state.noTokens);
    $("winYes").textContent = fmt(state.yesTokens) + " mUSDC";
    $("winNo").textContent = fmt(state.noTokens) + " mUSDC";
    var claimBtn = $("claimBtn");
    if (state.resolved) {
      var win = state.resolved === "yes" ? state.yesTokens : state.noTokens;
      claimBtn.disabled = state.claimed || win <= 0;
      $("claimNote").textContent = state.claimed
        ? "Claimed. Demo payout was " + fmt(win) + " mUSDC."
        : "Resolved " + state.resolved.toUpperCase() + " (demo). You can claim " + fmt(win) + " mUSDC.";
    } else {
      claimBtn.disabled = true;
      $("claimNote").textContent = "Claim unlocks after the market resolves (Dec 7 close, published Dec 8).";
    }
    updateEstimate();
    save();
  }

  function updateEstimate() {
    var amt = Number($("amount").value);
    if (!(amt > 0)) { $("estimate").textContent = "Enter an amount to see your quote."; return; }
    var y = quoteYes(amt);
    var n = quoteNo(amt);
    $("estimate").textContent =
      amt + " mUSDC → about " + fmt(y) + " YES tokens (worth " + fmt(y) +
      " mUSDC if YES wins) or about " + fmt(n) + " NO tokens (worth " + fmt(n) +
      " mUSDC if NO wins). 2% fee included.";
  }

  function buy(side) {
    var amt = Number($("amount").value);
    var msg = $("tradeMsg");
    if (state.resolved) { msg.textContent = "Market already resolved (demo). Reset the demo to trade again."; return; }
    if (!(amt > 0)) { msg.textContent = "Enter an amount above 0."; return; }
    if (amt > state.balance) { msg.textContent = "Not enough demo balance (" + fmt(state.balance) + " mUSDC)."; return; }
    var out = side === "yes" ? quoteYes(amt) : quoteNo(amt);
    if (out <= 0) { msg.textContent = "Quote failed — try a smaller amount."; return; }
    // Apply the toy CPAMM move: the paid leg joins the opposite reserve,
    // the bought leg leaves the pool; the buyer also keeps the minted leg.
    var paid = amt * (1 - FEE);
    var k = state.yesReserve * state.noReserve;
    if (side === "yes") {
      state.noReserve += paid;
      state.yesReserve = k / state.noReserve;
      state.yesTokens += out;
    } else {
      state.yesReserve += paid;
      state.noReserve = k / state.yesReserve;
      state.noTokens += out;
    }
    state.balance -= amt;
    state.volume += amt;
    msg.textContent = "Bought " + fmt(out) + " " + side.toUpperCase() + " tokens for " + amt + " mUSDC (demo).";
    render();
  }

  function claim() {
    if (!state.resolved || state.claimed) return;
    var win = state.resolved === "yes" ? state.yesTokens : state.noTokens;
    state.balance += win;
    state.yesTokens = 0;
    state.noTokens = 0;
    state.claimed = true;
    $("tradeMsg").textContent = "Claimed " + fmt(win) + " mUSDC (demo).";
    render();
  }

  function tickCountdown() {
    var ms = END - Date.now();
    var el = $("countdown");
    if (ms <= 0) { el.textContent = "Dec 8, 00:00 WAT"; return; }
    var d = Math.floor(ms / 86400000);
    var h = Math.floor((ms % 86400000) / 3600000);
    var m = Math.floor((ms % 3600000) / 60000);
    el.textContent = d + "d " + h + "h " + m + "m";
  }

  // Wallet connect — attempts Phantom (window.solana) or Solflare
  // (window.solflare). UNTESTED in this environment (no wallet installed
  // here). If no wallet is present, the demo keeps working untouched.
  async function connectWallet() {
    var provider = (window.solana && window.solana.isPhantom)
      ? window.solana
      : (window.solflare || null);
    var status = $("walletStatus");
    if (!provider) {
      status.textContent = "Wallet: none detected (Phantom/Solflare). Demo mode continues — install a wallet and switch it to devnet to connect.";
      return;
    }
    try {
      var resp = await provider.connect();
      var key = resp.publicKey.toString();
      status.textContent = "Wallet: connected " + key.slice(0, 4) + "…" + key.slice(-4) + " (devnet — switch your wallet to devnet to trade for real).";
      $("connectBtn").textContent = key.slice(0, 4) + "…" + key.slice(-4);
      // Read-only mUSDC balance lookup on devnet; failure must not break the demo.
      try {
        var rpc = await fetch(DEVNET_RPC, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0", id: 1, method: "getTokenAccountsByOwner",
            params: [key, { mint: MUSDC_MINT }, { encoding: "jsonParsed" }],
          }),
        });
        var data = await rpc.json();
        var accounts = (data.result && data.result.value) || [];
        var bal = 0;
        accounts.forEach(function (a) {
          var amt = a.account && a.account.data && a.account.data.parsed &&
            a.account.data.parsed.info && a.account.data.parsed.info.tokenAmount;
          if (amt) bal += Number(amt.uiAmount || 0);
        });
        status.textContent += " mUSDC on devnet: " + fmt(bal) + ".";
      } catch (e) { /* balance lookup failed; demo unaffected */ }
    } catch (e) {
      status.textContent = "Wallet: connection declined or failed. Demo mode continues.";
    }
  }

  function bind() {
    $("buyYes").addEventListener("click", function () { buy("yes"); });
    $("buyNo").addEventListener("click", function () { buy("no"); });
    $("amount").addEventListener("input", updateEstimate);
    document.querySelectorAll(".chips button").forEach(function (b) {
      b.addEventListener("click", function () {
        $("amount").value = b.getAttribute("data-amt");
        updateEstimate();
      });
    });
    $("claimBtn").addEventListener("click", claim);
    $("connectBtn").addEventListener("click", connectWallet);
    $("shareBtn").addEventListener("click", function () {
      var text = $("shareText").textContent + " " + window.location.href;
      var done = function () { $("shareMsg").textContent = "Challenge copied — send it to someone who disagrees with you."; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { $("shareMsg").textContent = "Copy failed — long-press the text to copy it manually."; });
      } else { $("shareMsg").textContent = "Copy not supported here — long-press the text to copy it manually."; }
    });
    $("demoResolveYes").addEventListener("click", function () { state.resolved = "yes"; render(); });
    $("demoResolveNo").addEventListener("click", function () { state.resolved = "no"; render(); });
    $("demoReset").addEventListener("click", function () {
      state = defaultState();
      $("tradeMsg").textContent = "Demo reset.";
      render();
    });
  }

  bind();
  render();
  tickCountdown();
  setInterval(tickCountdown, 30000);
})();
