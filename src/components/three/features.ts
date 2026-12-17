/** Display features, in the order they are presented. Artwork comes from design/screens (see screens.json). */
export type FeatureMode = 'worldclock' | 'flipclock' | 'sports' | 'photos' | 'wallpapers' | 'message' | 'weather' | 'market';
export type ScreenMode = FeatureMode | 'brand' | 'blank';

export interface FeatureInfo {
  mode: FeatureMode;
  label: string;
  headline: string;
  description: string;
  /** Shown beside designs that contain example data. */
  sampleNote?: string;
}

export const FEATURE_LIST: FeatureInfo[] = [
  { mode: 'worldclock', label: 'World Clock', headline: 'Time, across the world.', description: 'Keep the places and moments that matter within view.' },
  { mode: 'flipclock', label: 'Flip Clock', headline: 'A different perspective on time.', description: 'Inspired by classic flip clocks — clean, calm and contemporary.' },
  { mode: 'sports', label: 'Sports Scores', headline: 'Stay connected to every game.', description: 'Scores laid out clearly, in calm, readable monochrome.', sampleNote: 'Scores shown are sample data for illustration.' },
  { mode: 'photos', label: 'Photos', headline: 'Your memories deserve a place.', description: 'Photographs rendered in soft monochrome, at home in any living or working space.' },
  { mode: 'wallpapers', label: 'Wallpapers', headline: 'Make your space yours.', description: 'Minimal wallpapers that quietly change the character of a room.' },
  { mode: 'message', label: 'Personalised Message', headline: 'A little something, just for you.', description: 'Words that matter, waiting for you whenever you look up.' },
  { mode: 'weather', label: 'Weather', headline: 'The day ahead, at a glance.', description: 'Today’s conditions and the days ahead, in one calm view.', sampleNote: 'Weather shown is sample data for illustration.' },
  { mode: 'market', label: 'Market Tracker', headline: 'Markets, without the noise.', description: 'Indices and prices you follow, summarised on one screen.', sampleNote: 'Market figures shown are sample data for illustration.' },
];

export const featureInfo = (mode: FeatureMode) => FEATURE_LIST.find((f) => f.mode === mode)!;
