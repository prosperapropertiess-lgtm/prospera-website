// "Good to know" starting tips for each month, for homes in Southwestern Ontario.
// These are only a starting point: Ebin edits the month's list before anything is sent.
// Keep them practical, true for any rental, and free of promises about who pays for what.

export const MONTH_TIPS: Record<number, string[]> = {
  1: [
    "Keep the heat at 15°C or higher, even when you're away. Cold rooms can freeze pipes.",
    "Keep snow clear of the outside vents for the furnace and dryer so they can breathe.",
    "No heat, or a draft that won't quit? Tell us the same day.",
  ],
  2: [
    "Press the test button on your smoke and carbon monoxide alarms. It takes ten seconds.",
    "Leave the heat on at 15°C or higher if you travel, so the pipes stay warm.",
    "Let us know about icy steps or walkways you see around the home.",
  ],
  3: [
    "The thaw brings water. If you see damp spots or water in the basement, tell us right away.",
    "Keep boxes and stored things a few inches off basement floors.",
    "Clocks go forward this month. A good time to test your alarms.",
  ],
  4: [
    "Spring rain finds small leaks. Tell us about any drips or stains on ceilings or around windows.",
    "Opening windows? Check the screens and let us know if any are torn.",
    "Please don't pour grease down the sink. It hardens in the pipes and blocks drains.",
  ],
  5: [
    "If your home has central air, turn it on once now. If it isn't cooling, tell us before the first hot day.",
    "Keep the area around the outdoor air conditioner clear of plants and storage.",
    "Tell us about any ants or pests early. They're much easier to deal with.",
  ],
  6: [
    "On hot days, closing blinds on sunny windows keeps the home noticeably cooler.",
    "Using a barbecue? Keep it well away from walls, railings and anything under an overhang.",
    "Going away for a while? Lock windows as well as doors.",
  ],
  7: [
    "Never leave a barbecue, candle or stove on when you step away.",
    "If the air conditioner stops cooling, turn it off and tell us. Running it iced over can damage it.",
    "Water plants early or late in the day. It's easier on the lawn and the water bill.",
  ],
  8: [
    "Tenant insurance covers your own belongings. The owner's insurance doesn't. It's worth having.",
    "Back-to-school season is busy on the roads. Park only in your own spot.",
    "Lock doors and windows whenever you're out, even for a short trip.",
  ],
  9: [
    "Cooler nights are coming. If the furnace makes odd noises when it first turns on, tell us.",
    "Keep the furnace area clear. No boxes or storage within a few feet of it.",
    "Check that windows close and latch properly before the cold sets in.",
  ],
  10: [
    "Before the first frost, unhook garden hoses from outside taps.",
    "Leaves block drains and eavestroughs. Tell us if water is spilling over when it rains.",
    "Clocks go back early next month. Test your smoke and carbon monoxide alarms then.",
  ],
  11: [
    "Clocks went back. Press the test button on every smoke and carbon monoxide alarm.",
    "Set the heat to 15°C or higher before you travel for the holidays.",
    "Keep outside vents clear of leaves now and snow later.",
  ],
  12: [
    "Away for the holidays? Keep the heat at 15°C or higher and let us know if you'll be gone more than a week.",
    "Candles and holiday lights: turn them off before bed or when you leave.",
    "Snow and ice can build up fast. Tell us about anything that looks unsafe around the home.",
  ],
};

export function tipsFor(period: string): string[] {
  return MONTH_TIPS[Number(period.slice(5, 7))] ?? [];
}
