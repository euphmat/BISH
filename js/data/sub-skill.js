"use strict";
/* =========================================================
   data/sub-skill.js - サブ機のスキル (フラグメントでサブ機に搭載する、特別な機能。ユーザーの指示)

   スキルはサブ機ごとに搭載する (state.subs[k].sk = { スキルのキー: 1 })。搭載は宇宙基地でだけ (game/sub.js の subSkillBuy)。
   右パネルの「スキル」の枠に、スキルごとのタイルが並ぶ (ui/panel.js。段 = 搭載したサブ機の数 / 持っているサブ機の数)。
   新しいスキルを足すときは SUB_SKILLS に足し、効き目は game/sub.js、設定の画面が要るなら ui/ に。いまあるスキルと同じ働きにしない

   いまあるスキル
     prio  優先採掘   素材を 3 つまで、優先する順に指定する (まだ見つけていない未知の素材も選べる)。
                      サブ機はその素材へ向かって掘り進み、拾い、持ち帰る (game/sub.js の「優先採掘」)。
                      いま取りに行けない素材 (地圧のかかった深い地層にしか無い・いまの武器では満タンの耐久でも掘りきれない: game/sub.js の subCanReach) は選べない (ユーザーの指示)。
                      選んだあとで届かなくなった素材 (耐久が足りない・道がふさがった) は、ふだんどおりに掘る
                      設定の画面は ui/sub-skill.js (右パネルのスキルの詳細・装備モーダルのサブ機の見出しから開く)
   ========================================================= */

const SUB_SKILLS = {
  prio: { name: "優先採掘", icon: "prio", cost: 2000 },   // cost = フラグメント (サブ機 1 機ごと。1 機目のサブ機 1,000 の 2 倍)
};
const SKILL_KEYS = Object.keys(SUB_SKILLS);
for (const k of SKILL_KEYS) SUB_SKILLS[k].key = k;
// 費用の表の形 (右パネルの素材のバーと同じ形: data/equipment.js の FRAG_KEY)
const SKILL_COST_MAPS = {};
for (const k of SKILL_KEYS) SKILL_COST_MAPS[k] = { [FRAG_KEY]: SUB_SKILLS[k].cost };

/* 優先採掘: 指定できる数と、優先 1〜3 の素材の価値 (掘る所の点数。ふだんの価値は 0.5〜十数: game/sub.js の subWant)。
   点数 = 価値 ÷ (そこまでの道のコスト + SUB_C) なので、優先 1 は優先 2 より 2.5 倍遠くても選ぶ */
const PRIO_N = 3;
const PRIO_VAL = [100, 40, 16];
const PRIO_RETRY = 40000;   // 優先の素材が届く所に無かったら、これだけ (ミリ秒) ふだんどおりに掘ってから、また探す
