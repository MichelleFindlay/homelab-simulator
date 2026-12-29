// Tuning numbers. Change these to rebalance the game without touching the engine.
export const BALANCE = {
  hoursPerSecond: 1, // game hours per real second at 1x
  speeds: [1, 2, 4],

  start: { money: 70, rep: 0, sanity: 80, approval: 72, chaos: 4 },
  wagePerMonth: 45, // what is left of the day job after bills
  overdraft: 150, // spending is refused below minus this
  bankruptDays: 21, // days allowed below zero before the bank loses patience
  pricePerKwh: 0.28,
  resale: 0.4,
  repairCost: 0.6,

  degradedFactor: 0.5,
  downRepFactor: 1.2, // how fast a dead service loses the Reputation it earned

  approval: { base: 53, drift: 0.045, noise: 3, billFree: 25, bill: 0.12, heatFrom: 32, heat: 0.8, brokenPromise: 1.5 },
  sanity: { base: 75, drift: 0.05, chaos: 0.32, incident: 6, noise: 1 },
  chaos: { perService: 0.012, perDevice: 0.015, fixRelief: 1 },

  ambient: { mean: 19, swing: 4 },
  throttleAt: 40,

  incidents: { firstAfterDays: 7, meanDays: [16, 14, 11, 11], minDays: 5, maxActive: 2, cooldownDays: 50, patienceHours: 240 },
  // Added to every Ignore that goes badly, multiplied by the stage's cost scale.
  badIgnore: { money: -13, rep: -4 },
  failure: { storageBase: 0.0003, storageWear: 0.05, hostBase: 0.0002, hostWear: 0.02, tripPerHour: 0.12 },
  ups: { freshDays: 90, efficiency: 0.9, rechargePerHour: 0.125, dudBase: 0.003, dudWear: 0.02 },
  solar: { export: 0.09, dirt: 0.55, reserve: 0.5, topUpW: 1500 }, // reserve: what a wall battery keeps back for a power cut
  generator: { tank: 40, perKwh: 0.34, idle: 0.4, pricePerLitre: 1.55, noise: 14, startOdds: 0.97, stale: 0.55, staleDays: 200, wear: 0.3 },
  pool: { stage: 5, minDisks: 3, minGb: 1000, perHour: 6, keepFree: 0.05, uneven: 0.08 }, // see engine/pool.js
  cluster: { minNodes: 3, moveHours: 1, copyPerHour: 1, keepFree: 0.12, shiftsPerHour: 8, uneven: 0.05 },
  // nerves: how many times likelier a drop gets over something costing `dear` or more. See engine/driver.js.
  driver: { nerves: 2, dear: 1500, worst: 0.35, most: 9, mostLost: 20, ceiling: 0.5, ceilingApproval: 6, turnsUp: 0.3, segue: 0.12, segueGap: 240, segueHours: 10, hoardSanity: 10 },
  // risk: the chance each hour of an unwatched print overheating. See engine/printer.js.
  printer: { noise: 5, dryerW: 35, risk: 0.0015, probeKeeps: 0.9, calibration: 0.4, wear: 0.3, wearPerHour: 0.004, cracked: 0.2, nozzle: 6, mostGrams: 5000, gearPrice: 38, giftDays: 30, nest: 0.35, fails: 0.012, watchSanity: 0.2 },
  // The Volt Face XL. See engine/car.js. inEff, outEff: what survives going in, and coming out. low: percent, below which the household minds.
  // night, dear: pounds a unit while it is cheap and while it is not. sellDear: what the street pays while it is dear.
  car: { kwh: 100, start: 64, maxW: 7000, socketW: 2000, inEff: 0.92, outEff: 0.92, miles: 3, target: 90, plainTarget: 80, low: 20, spare: 3,
    night: 0.09, dear: 0.42, sellDear: 0.24, nightHours: [0, 5], dearHours: [16, 20],
    permitDays: 10, permitLost: 0.35, cloudFails: 0.05, cloudHours: 14, errand: 0.005, cutErrand: 0.04, update: 0.025, updateHours: 4, loopAfter: 3, loopGap: 240,
    flatApproval: 7, lowApproval: 14, emptyApproval: 26, darkApproval: 6 },
  drill: { hours: 12, grace: 3, freshDays: 120 },
  delivery: { minHours: 18, maxHours: 66, outsideHours: 144, neighbourHours: 30 },
  jobs: { firstAfterDays: 9, minDays: 7, spreadDays: 9, maxWaiting: 2, patienceDays: 14 },
  storage: { spaces: 6 }, // a heavy box takes two
  cardboard: { hands: 6, bag: 12, collectDays: 14, ignoreUpTo: 5, approval: 0.6, worst: 8 },
  dust: { perDay: 1 / 55, heat: 0.3, wear: 0.8, doorOpen: 1.6 },
  climate: { perUnit: 7, wattsPerDegree: 85, recoverW: 900, coldBelow: 14, hotAbove: 17, gasPerKwh: 0.07, lowest: 15, highest: 32 }, // perUnit: degrees one air conditioner can take away
  joysPerDay: 3, // how many small pleasures count
  doorCooling: 2.5, // degrees, with the garage door up
  backup: { freshDays: 60, goodChance: 0.5, tested: 8, lucky: 14, none: 80 },
};
