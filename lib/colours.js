const ONScolours = {
  black: "#222",
  noData: "#DADADA",
  grey100: "#414042",
  grey75: "#707071",
  grey60: "#8D8C8E",
  grey50: "#A09FA0",
  grey40: "#b3b3b3",
  grey35: "#bcbcbd",
  grey30: "#C6C6C6",
  grey25: "#d5d5d6",
  grey20: "#d9d9d9",
  grey15: "#e2e2e3",
  grey10: "#efeff0",
  grey5: "#f5f5f6",
  white: "#fff",
  coralPink: "#F66068",
  oceanBlue: "#206095",
  skyBlue: "#27a0cc",
  skyBlueDark: "#1F80A3",
  nightBlue: "#003c57",
  emeraldGreen: "#118c7b",
  springGreen: "#a8bd3a",
  springGreenDark: "#8a9b2e",
  beetrootPurple: "#871A5B",
  coralPink: "#f66068",
  lavenderPurple: "#746cb1",
  mintGreen: "#22d0b6",
  mintGreenDark: "#1aa590",
  highlightOrange: "#f39431",
  highlightOrangeDark: "#f56927",
  darkLeafGreen: "#005253",
  female: "#6749A6",
  femaleLight: "#9A86E9",
  femaleAlt: "#9A86E9",
  male: "#2EA1A4",
  aquaTeal: "#00a3a6",
  leafGreen: "#0f8243",
  rubyRed: "#d0021b",
  jaffaOrange: "#fa6401",
  sunYellow: "#fbc900",
  neonYellow: "#f0f762",
  lightOrange: "#e8bb9b",
  oceanBlueTint: "#e9eff4",
  oceanBlueVibrant: "#1f8fd8",
  springGreenTint: "#c3c5b8",
  leafGreenTint: "#e7f3ec",
  leafGreenVibrant: "#10ca64",
  leafGreenDark10: "#073d20",
  leafGreenDark5: "#0c6b37",
  rubyRedTint: "#fae6e8",
  rubyRedVibrant: "#fd112d",
  jaffaOrangeTint: "#fff0e6",
  jaffaOrangeVibrant: "#ff7b24",
  sunYellowDark: "#e2b500",
  navyBlueLight: "#153b55"
};

  // palettes (laid out in the similar order to https://ons-design.notion.site/Colour-335407345de94442b2adccbaa0b0b6e6#ce3cd24f0c4846d49f39486ddb4b4815)

  // categorical
  ONScolours.categorical = {
    old: [ONScolours.oceanBlue, ONScolours.skyBlue, ONScolours.beetrootPurple, ONScolours.springGreen, ONScolours.coralPink, ONScolours.emeraldGreen],
    oldText: [ONScolours.oceanBlue, ONScolours.skyBlueDark, ONScolours.beetrootPurple, ONScolours.springGreenDark, ONScolours.coralPink, ONScolours.emeraldGreen],
    current: [ONScolours.oceanBlue, ONScolours.springGreen, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.darkLeafGreen, ONScolours.skyBlue],
    currentText: [ONScolours.oceanBlue, ONScolours.springGreenDark, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.darkLeafGreen, ONScolours.skyBlueDark],
    div: [ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.grey50, ONScolours.skyBlue, ONScolours.oceanBlue],
    line: [ONScolours.oceanBlue, ONScolours.springGreen, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.skyBlue, ONScolours.darkLeafGreen],
  };

  // positive and negative
  ONScolours.positive = ONScolours.oceanBlue;
  ONScolours.negative = ONScolours.coralPink;

  // female and male are in the const above

  // previous/current time period
  ONScolours.previous = "#959495";
  ONScolours.current = "#206095";

  // RAG (Red, Amber, Green) status / traffic lights
  ONScolours.rag = {
    red: ONScolours.rubyRed,
    amber: ONScolours.highlightOrange,
    green: ONScolours.aquaTeal,
    complete: ONScolours.nightBlue,
  };

  //sequential
  ONScolours.sequential = {
    standard: {
      3: ["#CDE594","#1F9EB7","#080C54"],
      4: ["#CDE594","#80C6A3","#1F9EB7","#080C54"],
      5: ["#CDE594","#80C6A3","#1F9EB7","#186290","#080C54"],
      6: ["#CDE594","#A3D3A0","#80C6A3","#1F9EB7","#186290","#080C54"],
      7: ["#CDE594","#A3D3A0","#80C6A3","#4CB1B5","#1F9EB7","#186290","#080C54"],
      8: ["#CDE594","#B6E0A2","#A3D3A0","#80C6A3","#4CB1B5","#1F9EB7","#186290","#080C54"],
      9: ["#CDE594","#B6E0A2","#A3D3A0","#80C6A3","#4CB1B5","#1F9EB7","#186290","#13406B","#080C54"]
    }
   };

  //diverging
  ONScolours.diverging = {
      standard: {
    3: ["#CE321F", "#FEF4D7", "#007590"],
    4: ["#CE321F", "#F7BA9B", "#B9C8BF", "#007590"],
    5: ["#CE321F", "#F0A384", "#FEF4D7", "#96B3B3", "#007590"],
    6: ["#CE321F", "#EB8D6C", "#FBCFB0", "#D4DAC9", "#81A6AC", "#007590"],
    7: ["#CE321F", "#E77E5D", "#F7BA9B", "#FEF4D7", "#B9C8BF", "#729EA8", "#007590"],
    8: ["#CE321F", "#E47252", "#F3AD8E", "#FCDABB", "#E0E1CD", "#A5BCB8", "#6798A4", "#007590"],
    9: ["#CE321F", "#E16A4A", "#F0A384", "#FAC6A6", "#FEF4D7", "#CAD3C5", "#96B3B3", "#5F93A2", "#007590"]
  },
    alternative: {
      3: ["#3E558A", "#F5F5F6", "#ED7320"],
      4: ["#3E558A", "#CAC6DE", "#FED4A6", "#ED7320"],
      5: ["#3E558A", "#958BBA", "#F5F5F6", "#FDA13C", "#ED7320"],
      6: ["#3E558A", "#958BBA", "#CAC6DE", "#FED4A6", "#FDA13C", "#ED7320"],
      7: ["#3E558A", "#958BBA", "#CAC6DE", "#F5F5F6", "#FED4A6", "#FDA13C", "#ED7320"],
      8: ["#3E558A", "#7A7FA6", "#958BBA", "#CAC6DE", "#F5F5F6", "#FED4A6", "#FDA13C", "#ED7320"],
      9: ["#3E558A", "#7A7FA6", "#958BBA", "#B6B1CC", "#CAC6DE", "#F5F5F6", "#FED4A6", "#FDA13C", "#ED7320"]
    },
    likertNew: {
      3: ["#B9220F", "#C7C3D2", "#005A6E"],
      4: ["#B9220F", "#DE958E", "#6CA3B3", "#005A6E"],
      5: ["#B9220F", "#E37C6E", "#C7C3D2", "#2D92A4", "#005A6E"],
      6: ["#B9220F", "#DC6C5B", "#D7A7A9", "#92B0BF", "#258699", "#005A6E"],
      7: ["#B9220F", "#D7614E", "#DE958E", "#C7C3D2", "#6CA3B3", "#207F92", "#005A6E"]
    }
  };

      // these are also in ONScolours but left here in case they are used elsewhere

const oldONSpalette = [ONScolours.oceanBlue, ONScolours.skyBlue, ONScolours.beetrootPurple, ONScolours.springGreen, ONScolours.coralPink, ONScolours.emeraldGreen];
const oldONStextPalette = [ONScolours.oceanBlue, ONScolours.skyBlueDark, ONScolours.beetrootPurple, ONScolours.springGreenDark, ONScolours.coralPink, ONScolours.emeraldGreen];

const ONSpalette = [ONScolours.oceanBlue, ONScolours.springGreen, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.darkLeafGreen, ONScolours.skyBlue];
const ONStextPalette = [ONScolours.oceanBlue, ONScolours.springGreenDark, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.darkLeafGreen, ONScolours.skyBlueDark];

const ONSdivPlatte = [ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.grey50, ONScolours.skyBlue, ONScolours.oceanBlue];
const ONSlinePalette = [ONScolours.oceanBlue, ONScolours.springGreen, ONScolours.beetrootPurple, ONScolours.coralPink, ONScolours.skyBlue, ONScolours.darkLeafGreen];

