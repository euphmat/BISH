"use strict";
/* =========================================================
   game/trip.js - 帰りに要る耐久・節目の知らせ

   - trip.need: 帰りに要る耐久 (returnCost)。HUD の耐久のバーと、自機のまわりの弧の帰りの線。残りの秒数は出さない (ユーザーの指示)
   - 節目の知らせ (ui/callout.js): そろそろ帰還 → 今すぐ帰還 (落とす数) / 積み荷 80% → 満載
     同じ段は 1 回だけ。落ち着いて TRIP_CALM 秒たつ・積み荷が減る・入港すると、また知らせる
   毎フレームの処理では配列もオブジェクトも作らない
   ========================================================= */

const CARGO_NEAR = 0.8;    // 積み荷がこの割合を超えたら「もうすぐ満載」
const TRIP_CALM = 15;      // 危なくない時間がこの秒続いたら、また知らせる
const TRIP_CALL_MS = 1500; // 知らせの間隔 (危ない知らせは待たない)

const trip = { need: 0, risk: 0, seen: 0, cargoSeen: 0, calm: 0, callAt: -1e9, calls: 0 };

function updateTrip(dt, now){
  const T = trip;
  if (base.docked || rescue.on){
    T.need = T.risk = T.seen = T.cargoSeen = T.calm = 0;
    return;
  }
  T.need = returnCost();
  T.risk = riskLevel();
  // 耐久の節目
  T.calm = T.risk ? 0 : T.calm + dt;
  if (T.calm > TRIP_CALM) T.seen = 0;
  if (T.risk > T.seen && state.hp > 0 && (T.risk === 2 || now - T.callAt >= TRIP_CALL_MS)){
    T.seen = T.risk; T.callAt = now; T.calls++;
    if (T.risk === 2){ const d = dropCount(); showCallout("crit", "warn", "今すぐ帰還", d ? `−${fmt(d)}` : ""); sfx("ui/warn", 1.1, dspSemi(5)); }
    else { showCallout("low", "return", "そろそろ帰還", ""); sfx("ui/warn"); }
    return;
  }
  // 積み荷の節目 (危ない知らせの直後には重ねない)
  const p = cargo.n / cargoCap(), st = p >= 1 ? 2 : p >= CARGO_NEAR ? 1 : 0;
  if (p < CARGO_NEAR * 0.75) T.cargoSeen = 0; else if (st < T.cargoSeen) T.cargoSeen = Math.max(st, 1);
  if (st > T.cargoSeen && now - T.callAt >= TRIP_CALL_MS){
    T.cargoSeen = st; T.callAt = now; T.calls++;
    if (st === 2){ cargo.fullT = 25; showCallout("full", "full", "満載", ""); sfx("charged", 0.7); }
    else { showCallout("near", "cargo", "積み荷", `${Math.floor(p * 100)}%`); sfx("ui/on", 0.9); }
  }
}
