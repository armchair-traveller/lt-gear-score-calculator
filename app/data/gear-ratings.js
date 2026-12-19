// Manual rating weights, optimal lines, and tier references. Keep the gear, piece,
// and stat order stable for share links and the initial calculator selections.
export default {
  "[sLv10] Weapons": {
    "Direct": {
      "DI": 11.318,
      "Stats": {
        "Maximum Damage": 2.178,
        "Critical Damage": 2.293,
        "Back Attack Damage": 2.512,
        "Attack/Intensity %": 2.649,
        "Attack/Intensity": 1.685,
        "Basic Stats %": 1.176,
        "Basic Stats": 0.723,
        "Minimum Damage": 2.256,
        "Strength/Magic": 0.903,
        "Defense Penetration": 1.1,
        "Static Damage %": 0.487,
        "Boss Added %": 0.468,
        "Normal Added %": 0.445
      },
      "Optimal": ["Maximum Damage", "Critical Damage", "Back Attack Damage", "Attack/Intensity %", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Hybrid": {
      "DI": 9.874,
      "Stats": {
        "Maximum Damage": 2.178,
        "Critical Damage": 2.341,
        "Attack/Intensity %": 2.153,
        "Basic Stats %": 1.667,
        "Attack/Intensity": 1.534,
        "Back Attack Damage": 1.675,
        "Basic Stats": 0.913,
        "Minimum Damage": 2.256,
        "Strength/Magic": 1.141,
        "Defense Penetration": 0.8,
        "Static Damage %": 0.543,
        "Boss Added %": 0.528,
        "Normal Added %": 0.491
      },
      "Optimal": ["Maximum Damage", "Critical Damage", "Attack/Intensity %", "Basic Stats %", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Summon": {
      "DI": 9.557,
      "Stats": {
        "Maximum Damage": 2.178,
        "Critical Damage": 2.468,
        "Attack/Intensity %": 1.791,
        "Basic Stats %": 2.011,
        "Basic Stats": 1.11,
        "Minimum Damage": 2.256,
        "Attack/Intensity": 1.232,
        "Strength/Magic": 1.387,
        "Back Attack Damage": 0.837,
        "Defense Penetration": 0.3,
        "Static Damage %": 0.614,
        "Boss Added %": 0.601,
        "Normal Added %": 0.551
      },
      "Optimal": ["Maximum Damage", "Critical Damage", "Attack/Intensity %", "Basic Stats %", "Basic Stats"],
      "Type": "Type A"
    },
    "Stone": {
      "DI": 5.072,
      "Stats": {
        "Maximum Damage": 1.344,
        "Minimum Damage": 1.392,
        "Strength/Magic %": 1.032,
        "Attack/Intensity": 0.878,
        "Basic Stats": 0.426,
        "Accuracy": 0.878,
        "Back Attack Damage": 1.118,
        "Strength/Magic": 0.548,
        "Static Damage %": 0.336,
        "Boss Added": 0.17,
        "Normal Added": 0.15,
        "Stamina": 0,
        "Maximum HP %": 0
      },
      "Optimal": ["Maximum Damage", "Strength/Magic %", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type B"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1NOJnyXFQNtGKABTaJVBZ1iLKg5wOQghvcxaZwbarbMk/edit?usp=sharing"
  },
  "[sLv5] Accessories": {
    "Cloak": {
      "DI": 5.24,
      "Stats": {
        "Critical Damage": 1.35,
        "Basic Stats %": 1.17,
        "Attack/Intensity": 1.18,
        "Strength/Magic": 0.88,
        "Basic Stats": 0.66,
        "Minimum Damage": 0.91,
        "Boss Added %": 0.41,
        "Normal Added %": 0.39,
        "Static Damage": 0.62,
        "Static Damage %": 0.47,
        "Back Attack Damage": 0.79,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Basic Stats %", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Earrings": {
      "DI": 4.55,
      "Stats": {
        "Critical Damage": 1.35,
        "Maximum Damage": 0.87,
        "Attack/Intensity": 0.79,
        "Strength/Magic": 0.88,
        "Basic Stats": 0.66,
        "Static Damage": 0.62,
        "Defense Penetration": 1,
        "Normal Added %": 0.39,
        "Static Damage %": 0.47,
        "Minimum Damage": 0.91,
        "Back Attack Damage": 0.79,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Maximum Damage", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Ring": {
      "DI": 5.26,
      "Stats": {
        "Maximum Damage": 0.87,
        "Attack/Intensity %": 1.59,
        "Cooldown Reduction": 1.35,
        "Attack/Intensity": 0.79,
        "Basic Stats": 0.66,
        "Static Damage": 0.62,
        "Boss Added %": 0.41,
        "Strength/Magic": 0.88,
        "Static Damage %": 0.47,
        "Minimum Damage": 0.91,
        "Back Attack Damage": 0.79,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Attack/Intensity %", "Cooldown Reduction", "Attack/Intensity", "Basic Stats"],
      "Type": "Type A"
    },
    "Sheet Link": ""
  },
  "[9999] Armor": {
    "Helmet": {
      "DI": 6.355,
      "Stats": {
        "Critical Damage": 1.824,
        "Normal Amplification": 1.541,
        "Basic Stats": 0.918,
        "Attack/Intensity": 1.16,
        "Accuracy": 0.912,
        "Strength/Magic": 1.16,
        "Minimum Damage": 1.48,
        "Back Attack Damage": 1.161,
        "Static Damage %": 0.647,
        "Boss Added Damage": 0.238,
        "Normal Added Damage": 0.186,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Normal Amplification", "Basic Stats", "Attack/Intensity", "Accuracy"],
      "Type": "Type A"
    },
    "Chestplate": {
      "DI": 7.671,
      "Stats": {
        "Maximum Damage": 1.116,
        "Basic Stats %": 2.13,
        "Attack/Intensity %": 2.347,
        "Basic Stats": 0.918,
        "Attack/Intensity": 1.16,
        "Strength/Magic": 1.16,
        "Minimum Damage": 1.48,
        "Back Attack Damage": 1.161,
        "Static Damage %": 0.647,
        "Boss Added Damage": 0.238,
        "Normal Added Damage": 0.186,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Basic Stats %", "Attack/Intensity %", "Basic Stats", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Fauld": {
      "DI": 7.671,
      "Stats": {
        "Maximum Damage": 1.116,
        "Basic Stats %": 2.13,
        "Attack/Intensity %": 2.347,
        "Basic Stats": 0.918,
        "Attack/Intensity": 1.16,
        "Strength/Magic": 1.16,
        "Minimum Damage": 1.48,
        "Back Attack Damage": 1.161,
        "Static Damage %": 0.647,
        "Boss Added Damage": 0.238,
        "Normal Added Damage": 0.186,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Basic Stats %", "Attack/Intensity %", "Basic Stats", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Gloves": {
      "DI": 7.791,
      "Stats": {
        "Critical Damage": 1.824,
        "Attack/Intensity %": 2.347,
        "Boss Amplification": 1.542,
        "Basic Stats": 0.918,
        "Attack/Intensity": 1.16,
        "Strength/Magic": 1.16,
        "Minimum Damage": 1.48,
        "Back Attack Damage": 1.161,
        "Static Damage %": 0.647,
        "Boss Added Damage": 0.238,
        "Normal Added Damage": 0.186,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Attack/Intensity %", "Boss Amplification", "Basic Stats", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Boots": {
      "DI": 7.214,
      "Stats": {
        "Critical Damage": 2.276,
        "Basic Stats %": 2.13,
        "Attack/Intensity": 1.16,
        "Basic Stats": 0.918,
        "Movement Speed": 0.73,
        "Strength/Magic": 1.16,
        "Minimum Damage": 1.48,
        "Back Attack Damage": 1.161,
        "Static Damage %": 0.647,
        "Boss Added Damage": 0.238,
        "Normal Added Damage": 0.186,
        "Stamina": 0,
        "Maximum HP %": 0,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Basic Stats %", "Attack/Intensity", "Basic Stats", "Movement Speed"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/11CI-FMnoX1_D9oPgbY1cAKplOdvaOkkPzZnJ6-3l7IU/edit?usp=sharing"
  },
  "[9999] Badge 6": {
    "Badge": {
      "DI": 5.308,
      "Stats": {
        "Boss Amplification": 1.263,
        "Maximum Damage": 0.763,
        "Minimum Damage": 1.015,
        "Strength/Magic": 1.308,
        "Attack/Intensity": 0.959
      },
      "Optimal": ["Boss Amplification", "Strength/Magic", "Minimum Damage", "Attack/Intensity", "Maximum Damage"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/13G6ct9OnSOMgInuzfXMjoHq6BKKzgI9zEYF8CvrMxrE/edit?usp=sharing"
  },
  "[9000] Accessories": {
    "Crystal": {
      "DI": 5.699,
      "Stats": {
        "Critical Damage": 1.47,
        "Basic Stats %": 1.206,
        "Minimum Damage": 1.168,
        "Boss Amplification": 1.026,
        "Attack/Intensity": 0.829,
        "Strength/Magic": 0.901,
        "Basic Stats": 0.676,
        "Static Damage": 0.452,
        "Static Damage %": 0.415,
        "Normal Added %": 0.239,
        "Back Attack Damage": 0.735,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Basic Stats %", "Minimum Damage", "Boss Amplification", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Glasses": {
      "DI": 4.8,
      "Stats": {
        "Attack/Intensity %": 1.356,
        "Minimum Damage": 1.168,
        "Maximum Damage": 0.9,
        "Accuracy": 0.7,
        "Basic Stats": 0.676,
        "Attack/Intensity": 0.829,
        "Strength/Magic": 0.901,
        "Static Damage": 0.452,
        "Static Damage %": 0.415,
        "Normal Added %": 0.239,
        "Back Attack Damage": 0.735,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Attack/Intensity %", "Minimum Damage", "Maximum Damage", "Accuracy", "Basic Stats"],
      "Type": "Type A"
    },
    "Stockings": {
      "DI": 5.297,
      "Stats": {
        "Dual Damage": 1.61,
        "Minimum Damage": 1.168,
        "Normal Amplification": 1.014,
        "Attack/Intensity": 0.829,
        "Basic Stats": 0.676,
        "Strength/Magic": 0.901,
        "Movement Speed": 0.7,
        "Static Damage": 0.452,
        "Static Damage %": 0.415,
        "Normal Added %": 0.239,
        "Back Attack Damage": 0.735,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Dual Damage", "Minimum Damage", "Normal Amplification", "Attack/Intensity", "Basic Stats"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1sN-2_7OVKn_fZlMOOreEBq2J3160lEsZrfShgoXFYWE/edit?usp=sharing"
  },
  "[8000] Weapons": {
    "Weapon": {
      "DI": 11.51,
      "Stats": {
        "Maximum Damage": 3.54,
        "Critical Damage": 2.89,
        "Attack/Intensity %": 1.98,
        "Basic Stats %": 1.75,
        "Basic Stats": 1.35,
        "Minimum Damage": 1.78,
        "Attack/Intensity": 1.71,
        "Strength/Magic": 1.65,
        "Defense Penetration": 1.1,
        "Static Damage": 0.83,
        "Static Damage %": 0.65,
        "Boss Added %": 0.56,
        "Normal Added %": 0.2,
        "Back Attack Damage": 2.402,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Critical Damage", "Attack/Intensity %", "Basic Stats %", "Basic Stats"],
      "Type": "Type A"
    },
    "Stone": {
      "DI": 6.06,
      "Stats": {
        "Maximum Damage": 1.94,
        "Strength/Magic %": 1.17,
        "Attack/Intensity": 1.08,
        "Strength/Magic": 1.05,
        "Basic Stats": 0.82,
        "Minimum Damage": 1.07,
        "Static Damage": 0.67,
        "Static Damage %": 0.59,
        "Accuracy": 0.49,
        "Boss Added": 0.23,
        "Normal Added": 0.16,
        "Back Attack Damage": 1.445,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Strength/Magic %", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type B"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1NOJnyXFQNtGKABTaJVBZ1iLKg5wOQghvcxaZwbarbMk/edit?usp=sharing"
  },
  "[7000] Accessories": {
    "Cloak": {
      "DI": 5.69,
      "Stats": {
        "Critical Damage": 1.56,
        "Basic Stats %": 1.39,
        "Attack/Intensity": 1.21,
        "Strength/Magic": 0.94,
        "Basic Stats": 0.74,
        "Minimum Damage": 0.58,
        "Boss Added %": 0.29,
        "Normal Added %": 0.18,
        "Static Damage": 0.79,
        "Static Damage %": 0.44,
        "Back Attack Damage": 0.78,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Basic Stats %", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Earrings": {
      "DI": 5.32,
      "Stats": {
        "Critical Damage": 1.56,
        "Maximum Damage": 1.32,
        "Attack/Intensity": 0.91,
        "Strength/Magic": 0.94,
        "Basic Stats": 0.74,
        "Static Damage": 0.79,
        "Defense Penetration": 1,
        "Normal Added %": 0.18,
        "Static Damage %": 0.44,
        "Minimum Damage": 0.58,
        "Back Attack Damage": 0.78,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Maximum Damage", "Attack/Intensity", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Ring": {
      "DI": 6.09,
      "Stats": {
        "Maximum Damage": 1.32,
        "Attack/Intensity %": 1.68,
        "Cooldown Reduction": 1.56,
        "Attack/Intensity": 0.94,
        "Basic Stats": 0.74,
        "Static Damage": 0.79,
        "Boss Added %": 0.29,
        "Strength/Magic": 0.94,
        "Static Damage %": 0.44,
        "Minimum Damage": 0.58,
        "Back Attack Damage": 0.78,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Attack/Intensity %", "Cooldown Reduction", "Attack/Intensity", "Basic Stats"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1jwj8XJT2Ing0JhxWCEX9TnT86gB869AvHGMulF6yt5o/edit?usp=sharing"
  },
  "[6000] Armor": {
    "Helmet": {
      "DI": 8.93,
      "Stats": {
        "Critical Damage": 2.91,
        "Basic Stats": 1.36,
        "Normal Amplification": 1.59,
        "Strength/Magic": 1.7,
        "Accuracy": 1.71,
        "Other (Non-damaging)": 0,
        "Attack/Intensity": 1.29,
        "Minimum Damage": 0.94,
        "Static Damage %": 0.48,
        "Back Attack Damage": 1.455,
        "Only Strength/Magic": 1.7
      },
      "Optimal": ["Critical Damage", "Strength/Magic", "Normal Amplification", "Basic Stats", "Accuracy"],
      "Type": "Type A"
    },
    "Chestplate": {
      "DI": 9.07,
      "Stats": {
        "Maximum Damage": 2.39,
        "Attack/Intensity %": 2.27,
        "Basic Stats %": 1.62,
        "Strength/Magic": 1.7,
        "Basic Stats": 1.36,
        "Attack/Intensity": 1.29,
        "Minimum Damage": 0.94,
        "Static Damage %": 0.48,
        "Only Strength/Magic": 1.7,
        "Back Attack Damage": 1.455,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Attack/Intensity %", "Basic Stats %", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Fauld": {
      "DI": 9.07,
      "Stats": {
        "Maximum Damage": 2.39,
        "Attack/Intensity %": 2.27,
        "Basic Stats %": 1.62,
        "Strength/Magic": 1.7,
        "Basic Stats": 1.36,
        "Attack/Intensity": 1.29,
        "Minimum Damage": 0.94,
        "Static Damage %": 0.48,
        "Only Strength/Magic": 1.7,
        "Back Attack Damage": 1.455,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Maximum Damage", "Attack/Intensity %", "Basic Stats %", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Gloves": {
      "DI": 9.18,
      "Stats": {
        "Critical Damage": 2.91,
        "Attack/Intensity %": 2.27,
        "Boss Amplification": 1.21,
        "Strength/Magic": 1.7,
        "Basic Stats": 1.36,
        "Attack/Intensity": 1.29,
        "Minimum Damage": 0.94,
        "Static Damage %": 0.48,
        "Only Strength/Magic": 1.7,
        "Back Attack Damage": 1.455,
        "Other (Non-damaging)": 0
      },
      "Optimal": ["Critical Damage", "Attack/Intensity %", "Boss Amplification", "Strength/Magic", "Basic Stats"],
      "Type": "Type A"
    },
    "Boots": {
      "DI": 10.41,
      "Stats": {
        "Critical Damage": 4.36,
        "Basic Stats %": 1.62,
        "Strength/Magic": 1.7,
        "Basic Stats": 1.36,
        "Movement Speed": 1.71,
        "Other (Non-damaging)": 0,
        "Attack/Intensity": 1.29,
        "Minimum Damage": 0.94,
        "Static Damage %": 0.48,
        "Back Attack Damage": 1.455,
        "Only Strength/Magic": 1.7
      },
      "Optimal": ["Critical Damage", "Basic Stats %", "Strength/Magic", "Basic Stats", "Movement Speed"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1orT5LEc09Cux9s3Ocmau4BRIHxCNa8t9j0Ibj2UOHUI/edit?usp=sharing"
  },
  "[5000] Accessories": {
    "Crystal": {
      "DI": 4.55,
      "Stats": {
        "Critical Damage": 1.57,
        "Attack/Intensity": 1.04,
        "Strength/Magic": 0.9,
        "Basic Stats": 0.54,
        "Minimum Damage": 0.5
      },
      "Optimal": ["Critical Damage", "Attack/Intensity", "Strength/Magic", "Basic Stats", "Minimum Damage"],
      "Type": "Type A"
    },
    "Glasses": {
      "DI": 2.48,
      "Stats": {
        "Attack/Intensity": 1.04,
        "Strength/Magic": 0.9,
        "Basic Stats": 0.54,
        "Accuracy": 0,
        "Maximum HP": 0
      },
      "Optimal": ["Attack/Intensity", "Strength/Magic", "Basic Stats", "Accuracy", "Maximum HP"],
      "Type": "Type B"
    },
    "Stockings": {
      "DI": 3.24,
      "Stats": {
        "Attack/Intensity": 1.04,
        "Strength/Magic": 0.9,
        "Basic Stats": 0.54,
        "Static Damage": 0.76,
        "Movement Speed": 0
      },
      "Optimal": ["Attack/Intensity", "Strength/Magic", "Static Damage", "Basic Stats", "Movement Speed"],
      "Type": "Type C"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1v-KGbiRoQkTeyNeCVOcQZJNZH1Up5tgwJh7uOiNIoqM/edit?usp=sharing"
  },
  "[4000] Weapon": {
    "Weapon": {
      "DI": 15.51,
      "Stats": {
        "Maximum Damage": 6.5,
        "Critical Damage": 4.7,
        "Attack/Intensity %": 2,
        "Strength/Magic %": 1.31,
        "Defense Penetration": 1
      },
      "Optimal": ["Maximum Damage", "Critical Damage", "Attack/Intensity %", "Strength/Magic %", "Defense Penetration"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/1A-ZMlTiZ2Qfn0QLZqi0JNtsZpmdDb-3zy6c_4sKDzF0/edit?usp=sharing"
  },
  "[3500] Badge 6": {
    "Badge": {
      "DI": 4.26,
      "Stats": {
        "Boss Amplification": 1.38,
        "Maximum Damage": 1.02,
        "Static Damage": 0.72,
        "Strength/Magic": 0.57,
        "Attack/Intensity": 0.57
      },
      "Optimal": ["Boss Amplification", "Maximum Damage", "Static Damage", "Strength/Magic", "Attack/Intensity"],
      "Type": "Type A"
    },
    "Sheet Link": "https://docs.google.com/spreadsheets/d/15i1iPZVCE6WbMmE47cx-dCk1X5KPqVEGCa_O-j4pzIw/edit?usp=sharing"
  }
}
