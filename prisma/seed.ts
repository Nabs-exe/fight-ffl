import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// ---------------------------------------------------------------------------
// Scoring rules as specified
// ---------------------------------------------------------------------------

const SCORING_RULES: { rule_key: string; value: number; description: string }[] = [
  { rule_key: "sig_strike", value: 0.5, description: "Points per significant strike landed" },
  { rule_key: "knockdown", value: 10, description: "Points per knockdown scored" },
  { rule_key: "takedown", value: 5, description: "Points per takedown completed" },
  { rule_key: "sub_attempt", value: 5, description: "Points per submission attempt" },
  { rule_key: "reversal", value: 3, description: "Points per reversal" },
  { rule_key: "control_per_sec", value: 0.03, description: "Points per second of control time" },
  { rule_key: "win", value: 20, description: "Bonus for winning a fight" },
  { rule_key: "finish_bonus", value: 20, description: "Bonus for winning by finish (KO/TKO/SUB)" },
  { rule_key: "ko_bonus", value: 15, description: "Additional bonus for KO/TKO victory" },
  { rule_key: "sub_win", value: 15, description: "Additional bonus for submission victory" },
  { rule_key: "decision_win", value: 5, description: "Bonus for winning by decision" },
  { rule_key: "round_1_finish", value: 25, description: "Bonus for first round finish" },
  { rule_key: "round_2_finish", value: 15, description: "Bonus for second round finish" },
  { rule_key: "round_3_finish", value: 10, description: "Bonus for third round finish" },
  { rule_key: "knocked_down", value: -5, description: "Penalty for being knocked down" },
  { rule_key: "loss", value: -10, description: "Penalty for losing a fight" },
  { rule_key: "finished", value: -15, description: "Penalty for being finished (KO/TKO/SUB)" },
];

// ---------------------------------------------------------------------------
// Fighters data (20+ across weight classes)
// ---------------------------------------------------------------------------

const FIGHTERS: { name: string; nickname: string | null; weight_class: string; ufc_ranking: number | null }[] = [
  // Heavyweight
  { name: "Tom Aspinall", nickname: "The Honey Badger", weight_class: "Heavyweight", ufc_ranking: 1 },
  { name: "Ciryl Gane", nickname: "Bon Gamin", weight_class: "Heavyweight", ufc_ranking: 3 },
  { name: "Sergei Pavlovich", nickname: null, weight_class: "Heavyweight", ufc_ranking: 5 },

  // Light Heavyweight
  { name: "Alex Pereira", nickname: "Poatan", weight_class: "Light Heavyweight", ufc_ranking: null },
  { name: "Jamahal Hill", nickname: "Sweet Dreams", weight_class: "Light Heavyweight", ufc_ranking: 1 },
  { name: "Magomed Ankalaev", nickname: null, weight_class: "Light Heavyweight", ufc_ranking: 2 },

  // Middleweight
  { name: "Dricus Du Plessis", nickname: "Stillknocks", weight_class: "Middleweight", ufc_ranking: null },
  { name: "Sean Strickland", nickname: "Tarzan", weight_class: "Middleweight", ufc_ranking: 1 },
  { name: "Robert Whittaker", nickname: "The Reaper", weight_class: "Middleweight", ufc_ranking: 3 },

  // Welterweight
  { name: "Belal Muhammad", nickname: "Remember The Name", weight_class: "Welterweight", ufc_ranking: null },
  { name: "Leon Edwards", nickname: "Rocky", weight_class: "Welterweight", ufc_ranking: 1 },
  { name: "Kamaru Usman", nickname: "The Nigerian Nightmare", weight_class: "Welterweight", ufc_ranking: 3 },

  // Lightweight
  { name: "Islam Makhachev", nickname: null, weight_class: "Lightweight", ufc_ranking: null },
  { name: "Charles Oliveira", nickname: "Do Bronx", weight_class: "Lightweight", ufc_ranking: 1 },
  { name: "Arman Tsarukyan", nickname: "Ahalkalakets", weight_class: "Lightweight", ufc_ranking: 2 },
  { name: "Justin Gaethje", nickname: "The Highlight", weight_class: "Lightweight", ufc_ranking: 4 },

  // Featherweight
  { name: "Ilia Topuria", nickname: "El Matador", weight_class: "Featherweight", ufc_ranking: null },
  { name: "Alexander Volkanovski", nickname: "The Great", weight_class: "Featherweight", ufc_ranking: 1 },
  { name: "Max Holloway", nickname: "Blessed", weight_class: "Featherweight", ufc_ranking: 2 },

  // Bantamweight
  { name: "Sean O'Malley", nickname: "Sugar", weight_class: "Bantamweight", ufc_ranking: null },
  { name: "Merab Dvalishvili", nickname: "The Machine", weight_class: "Bantamweight", ufc_ranking: 1 },
  { name: "Cory Sandhagen", nickname: "The Sandman", weight_class: "Bantamweight", ufc_ranking: 3 },
];

// ---------------------------------------------------------------------------
// Seed function
// ---------------------------------------------------------------------------

async function main() {
  console.log("Seeding database...");

  // Clean existing data (order matters for foreign keys)
  await prisma.fantasyScoreRecord.deleteMany();
  await prisma.draftPick.deleteMany();
  await prisma.fightStat.deleteMany();
  await prisma.roster.deleteMany();
  await prisma.leagueMembership.deleteMany();
  await prisma.league.deleteMany();
  await prisma.fight.deleteMany();
  await prisma.fighter.deleteMany();
  await prisma.event.deleteMany();
  await prisma.customFighter.deleteMany();
  await prisma.gameSession.deleteMany();
  await prisma.scoringRule.deleteMany();
  await prisma.user.deleteMany();

  // ── 1. Scoring Rules ────────────────────────────────────────────────────
  console.log("  Creating scoring rules...");
  for (const rule of SCORING_RULES) {
    await prisma.scoringRule.create({ data: rule });
  }

  // ── 2. Users ────────────────────────────────────────────────────────────
  console.log("  Creating users...");
  const passwordHash = await bcrypt.hash("test1234", 10);

  const alice = await prisma.user.create({
    data: {
      username: "alice",
      email: "alice@test.com",
      password_hash: passwordHash,
      role: "USER",
    },
  });

  const bob = await prisma.user.create({
    data: {
      username: "bob",
      email: "bob@test.com",
      password_hash: passwordHash,
      role: "USER",
    },
  });

  const charlie = await prisma.user.create({
    data: {
      username: "charlie",
      email: "charlie@test.com",
      password_hash: passwordHash,
      role: "USER",
    },
  });

  // ── 3. Fighters ─────────────────────────────────────────────────────────
  console.log("  Creating fighters...");
  const fighters: Awaited<ReturnType<typeof prisma.fighter.create>>[] = [];
  for (const f of FIGHTERS) {
    const fighter = await prisma.fighter.create({ data: f });
    fighters.push(fighter);
  }

  // Helper to find fighter by name
  const f = (name: string) => {
    const found = fighters.find((fg) => fg.name === name);
    if (!found) throw new Error(`Fighter not found: ${name}`);
    return found;
  };

  // ── 4. Upcoming Event: UFC 312 ──────────────────────────────────────────
  console.log("  Creating upcoming event (UFC 312)...");
  const upcomingEvent = await prisma.event.create({
    data: {
      name: "UFC 312 - Sydney",
      date_time: daysFromNow(14),
      status: "UPCOMING",
      venue: "Qudos Bank Arena, Sydney, Australia",
    },
  });

  // 10 fights for UFC 312
  const upcomingFightPairs: [string, string][] = [
    ["Dricus Du Plessis", "Sean Strickland"],       // Main Event
    ["Islam Makhachev", "Arman Tsarukyan"],         // Co-Main
    ["Tom Aspinall", "Ciryl Gane"],
    ["Alex Pereira", "Jamahal Hill"],
    ["Ilia Topuria", "Alexander Volkanovski"],
    ["Sean O'Malley", "Merab Dvalishvili"],
    ["Robert Whittaker", "Kamaru Usman"],
    ["Charles Oliveira", "Justin Gaethje"],
    ["Max Holloway", "Cory Sandhagen"],
    ["Leon Edwards", "Belal Muhammad"],
  ];

  const upcomingFights: Awaited<ReturnType<typeof prisma.fight.create>>[] = [];
  for (let i = 0; i < upcomingFightPairs.length; i++) {
    const [nameA, nameB] = upcomingFightPairs[i];
    const fight = await prisma.fight.create({
      data: {
        event_id: upcomingEvent.id,
        fighter_a_id: f(nameA).id,
        fighter_b_id: f(nameB).id,
        order_num: i + 1,
        status: "SCHEDULED",
      },
    });
    upcomingFights.push(fight);
  }

  // ── 5. League for upcoming event ────────────────────────────────────────
  console.log("  Creating league...");
  const league = await prisma.league.create({
    data: {
      name: "Sydney Showdown League",
      event_id: upcomingEvent.id,
      invite_code: generateInviteCode(),
      owner_id: alice.id,
      draft_timer_secs: 60,
      roster_size: 5,
      status: "OPEN",
    },
  });

  // Memberships with snake draft order
  const members = [alice, bob, charlie];
  for (let i = 0; i < members.length; i++) {
    await prisma.leagueMembership.create({
      data: {
        league_id: league.id,
        user_id: members[i].id,
        draft_order: i + 1,
      },
    });
  }

  // Rosters for the upcoming league (empty, pre-draft)
  for (const member of members) {
    await prisma.roster.create({
      data: {
        league_id: league.id,
        user_id: member.id,
      },
    });
  }

  // ── 6. Past Event: UFC 311 ──────────────────────────────────────────────
  console.log("  Creating past event (UFC 311)...");
  const pastEvent = await prisma.event.create({
    data: {
      name: "UFC 311 - Los Angeles",
      date_time: daysAgo(30),
      status: "ENDED",
      venue: "Intuit Dome, Inglewood, California",
    },
  });

  // 5 completed fights for UFC 311
  const pastFightData: {
    a: string;
    b: string;
    statsA: { sig_strikes: number; takedowns: number; knockdowns: number; sub_attempts: number; control_secs: number; reversals: number; result: string; finish_round: number | null };
    statsB: { sig_strikes: number; takedowns: number; knockdowns: number; sub_attempts: number; control_secs: number; reversals: number; result: string; finish_round: number | null };
  }[] = [
    {
      a: "Islam Makhachev",
      b: "Arman Tsarukyan",
      statsA: { sig_strikes: 67, takedowns: 4, knockdowns: 0, sub_attempts: 3, control_secs: 240, reversals: 1, result: "WIN_SUB", finish_round: 2 },
      statsB: { sig_strikes: 42, takedowns: 1, knockdowns: 0, sub_attempts: 0, control_secs: 60, reversals: 0, result: "LOSS_SUB", finish_round: 2 },
    },
    {
      a: "Tom Aspinall",
      b: "Sergei Pavlovich",
      statsA: { sig_strikes: 23, takedowns: 0, knockdowns: 2, sub_attempts: 0, control_secs: 10, reversals: 0, result: "WIN_KO", finish_round: 1 },
      statsB: { sig_strikes: 8, takedowns: 0, knockdowns: 0, sub_attempts: 0, control_secs: 0, reversals: 0, result: "LOSS_KO", finish_round: 1 },
    },
    {
      a: "Jamahal Hill",
      b: "Magomed Ankalaev",
      statsA: { sig_strikes: 85, takedowns: 0, knockdowns: 1, sub_attempts: 0, control_secs: 20, reversals: 0, result: "WIN_DEC", finish_round: null },
      statsB: { sig_strikes: 79, takedowns: 3, knockdowns: 0, sub_attempts: 1, control_secs: 180, reversals: 1, result: "LOSS_DEC", finish_round: null },
    },
    {
      a: "Max Holloway",
      b: "Cory Sandhagen",
      statsA: { sig_strikes: 112, takedowns: 0, knockdowns: 1, sub_attempts: 0, control_secs: 5, reversals: 0, result: "WIN_KO", finish_round: 3 },
      statsB: { sig_strikes: 94, takedowns: 2, knockdowns: 0, sub_attempts: 0, control_secs: 45, reversals: 0, result: "LOSS_KO", finish_round: 3 },
    },
    {
      a: "Charles Oliveira",
      b: "Justin Gaethje",
      statsA: { sig_strikes: 58, takedowns: 3, knockdowns: 0, sub_attempts: 2, control_secs: 150, reversals: 2, result: "WIN_SUB", finish_round: 2 },
      statsB: { sig_strikes: 71, takedowns: 0, knockdowns: 1, sub_attempts: 0, control_secs: 15, reversals: 0, result: "LOSS_SUB", finish_round: 2 },
    },
  ];

  const pastFights: Awaited<ReturnType<typeof prisma.fight.create>>[] = [];
  for (let i = 0; i < pastFightData.length; i++) {
    const pd = pastFightData[i];
    const fight = await prisma.fight.create({
      data: {
        event_id: pastEvent.id,
        fighter_a_id: f(pd.a).id,
        fighter_b_id: f(pd.b).id,
        order_num: i + 1,
        status: "COMPLETED",
      },
    });
    pastFights.push(fight);

    // Create fight stats for both fighters
    await prisma.fightStat.create({
      data: {
        fight_id: fight.id,
        fighter_id: f(pd.a).id,
        ...pd.statsA,
      },
    });
    await prisma.fightStat.create({
      data: {
        fight_id: fight.id,
        fighter_id: f(pd.b).id,
        ...pd.statsB,
      },
    });
  }

  // ── 7. Past league with completed draft and scores ──────────────────────
  console.log("  Creating past league with results...");
  const pastLeague = await prisma.league.create({
    data: {
      name: "LA Fight Night League",
      event_id: pastEvent.id,
      invite_code: generateInviteCode(),
      owner_id: alice.id,
      draft_timer_secs: 60,
      roster_size: 5,
      status: "COMPLETED",
    },
  });

  // Memberships
  for (let i = 0; i < members.length; i++) {
    await prisma.leagueMembership.create({
      data: {
        league_id: pastLeague.id,
        user_id: members[i].id,
        draft_order: i + 1,
      },
    });
  }

  // Rosters with drafted fighters
  // Alice's roster (5 fighters)
  const aliceRoster = await prisma.roster.create({
    data: {
      league_id: pastLeague.id,
      user_id: alice.id,
      captain_fighter_id: f("Islam Makhachev").id,
    },
  });

  const aliceFighterNames = [
    "Islam Makhachev",
    "Tom Aspinall",
    "Jamahal Hill",
    "Max Holloway",
    "Ilia Topuria",
  ];

  // Bob's roster
  const bobRoster = await prisma.roster.create({
    data: {
      league_id: pastLeague.id,
      user_id: bob.id,
      captain_fighter_id: f("Charles Oliveira").id,
    },
  });

  const bobFighterNames = [
    "Charles Oliveira",
    "Arman Tsarukyan",
    "Sergei Pavlovich",
    "Cory Sandhagen",
    "Alexander Volkanovski",
  ];

  // Charlie's roster
  const charlieRoster = await prisma.roster.create({
    data: {
      league_id: pastLeague.id,
      user_id: charlie.id,
      captain_fighter_id: f("Justin Gaethje").id,
    },
  });

  const charlieFighterNames = [
    "Justin Gaethje",
    "Magomed Ankalaev",
    "Sean Strickland",
    "Dricus Du Plessis",
    "Leon Edwards",
  ];

  // Create draft picks (snake order: R1 alice-bob-charlie, R2 charlie-bob-alice, ...)
  const draftOrder = [
    // Round 1: 1,2,3
    // Round 2: 3,2,1
    // Round 3: 1,2,3
    // Round 4: 3,2,1
    // Round 5: 1,2,3
    { roster: aliceRoster, names: aliceFighterNames },
    { roster: bobRoster, names: bobFighterNames },
    { roster: charlieRoster, names: charlieFighterNames },
  ];

  // Snake draft: generate proper pick numbers
  const memberCount = 3;
  const rosterSize = 5;
  let pickNumber = 0;

  for (let round = 1; round <= rosterSize; round++) {
    const isEvenRound = round % 2 === 0;
    for (let i = 0; i < memberCount; i++) {
      pickNumber++;
      const memberIdx = isEvenRound ? memberCount - 1 - i : i;
      const entry = draftOrder[memberIdx];
      const fighterName = entry.names[round - 1];
      await prisma.draftPick.create({
        data: {
          roster_id: entry.roster.id,
          fighter_id: f(fighterName).id,
          pick_number: pickNumber,
          round_number: round,
        },
      });
    }
  }

  // ── 8. Fantasy score records for the past event ─────────────────────────
  console.log("  Calculating fantasy scores for past event...");

  // Load scoring rules from DB for calculation
  const rules = await prisma.scoringRule.findMany();
  const ruleMap = new Map<string, number>();
  for (const r of rules) {
    ruleMap.set(r.rule_key, r.value);
  }

  const rv = (key: string, fallback: number = 0) => ruleMap.get(key) ?? fallback;

  // Calculate score for a fighter given their stats
  function calcScore(
    stats: typeof pastFightData[0]["statsA"],
    isCaptain: boolean
  ): { total: number; breakdown: Record<string, number> } {
    const breakdown: Record<string, number> = {};

    breakdown.sig_strikes = stats.sig_strikes * rv("sig_strike", 0.5);
    breakdown.knockdowns = stats.knockdowns * rv("knockdown", 10);
    breakdown.takedowns = stats.takedowns * rv("takedown", 5);
    breakdown.sub_attempts = stats.sub_attempts * rv("sub_attempt", 5);
    breakdown.reversals = stats.reversals * rv("reversal", 3);
    breakdown.control_time = stats.control_secs * rv("control_per_sec", 0.03);

    const isWin = stats.result.startsWith("WIN");
    const isLoss = stats.result.startsWith("LOSS");

    if (isWin) {
      breakdown.win = rv("win", 20);

      if (stats.result === "WIN_KO" || stats.result === "WIN_TKO") {
        breakdown.finish_bonus = rv("finish_bonus", 20);
        breakdown.ko_bonus = rv("ko_bonus", 15);
        if (stats.finish_round === 1) breakdown.round_finish = rv("round_1_finish", 25);
        else if (stats.finish_round === 2) breakdown.round_finish = rv("round_2_finish", 15);
        else if (stats.finish_round === 3) breakdown.round_finish = rv("round_3_finish", 10);
      } else if (stats.result === "WIN_SUB") {
        breakdown.finish_bonus = rv("finish_bonus", 20);
        breakdown.sub_win = rv("sub_win", 15);
        if (stats.finish_round === 1) breakdown.round_finish = rv("round_1_finish", 25);
        else if (stats.finish_round === 2) breakdown.round_finish = rv("round_2_finish", 15);
        else if (stats.finish_round === 3) breakdown.round_finish = rv("round_3_finish", 10);
      } else if (stats.result === "WIN_DEC") {
        breakdown.decision_win = rv("decision_win", 5);
      }
    }

    if (isLoss) {
      breakdown.loss = rv("loss", -10);
      if (stats.result === "LOSS_KO" || stats.result === "LOSS_TKO" || stats.result === "LOSS_SUB") {
        breakdown.finished = rv("finished", -15);
      }
    }

    // Penalty for being knocked down (applied to the fighter who GOT knocked down)
    // This is tracked via the opponent's knockdown stat, but for simplicity
    // we apply knocked_down penalty based on the opposing side stats
    // (This is handled separately below)

    let total = Object.values(breakdown).reduce((sum, v) => sum + v, 0);

    if (isCaptain) {
      breakdown.captain_multiplier = 1.5;
      total *= 1.5;
    }

    return { total: Math.round(total * 100) / 100, breakdown };
  }

  // Generate fantasy scores for each roster's fighters
  const rosterConfigs = [
    { roster: aliceRoster, fighterNames: aliceFighterNames, captainName: "Islam Makhachev" },
    { roster: bobRoster, fighterNames: bobFighterNames, captainName: "Charles Oliveira" },
    { roster: charlieRoster, fighterNames: charlieFighterNames, captainName: "Justin Gaethje" },
  ];

  for (const config of rosterConfigs) {
    for (const fighterName of config.fighterNames) {
      // Find the fighter's stats from the past fight data
      const fightData = pastFightData.find((fd) => fd.a === fighterName || fd.b === fighterName);
      if (!fightData) continue; // Fighter wasn't in any past fights (e.g. Ilia Topuria)

      const stats = fightData.a === fighterName ? fightData.statsA : fightData.statsB;
      const isCaptain = fighterName === config.captainName;
      const { total, breakdown } = calcScore(stats, isCaptain);

      await prisma.fantasyScoreRecord.create({
        data: {
          roster_id: config.roster.id,
          fighter_id: f(fighterName).id,
          total_pts: total,
          breakdown_json: breakdown,
        },
      });
    }
  }

  // ── Summary ─────────────────────────────────────────────────────────────
  const userCount = await prisma.user.count();
  const fighterCount = await prisma.fighter.count();
  const eventCount = await prisma.event.count();
  const leagueCount = await prisma.league.count();
  const fightCount = await prisma.fight.count();
  const ruleCount = await prisma.scoringRule.count();
  const scoreCount = await prisma.fantasyScoreRecord.count();

  console.log("\nSeed complete!");
  console.log(`  Users:           ${userCount}`);
  console.log(`  Fighters:        ${fighterCount}`);
  console.log(`  Events:          ${eventCount}`);
  console.log(`  Leagues:         ${leagueCount}`);
  console.log(`  Fights:          ${fightCount}`);
  console.log(`  Scoring Rules:   ${ruleCount}`);
  console.log(`  Score Records:   ${scoreCount}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("Seed failed:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
