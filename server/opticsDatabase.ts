export interface OpticalLensProfile {
  id: string;
  maker: string;
  mount: string;
  match: string[];
  label: string;
  dsx: number;
  k1: number;
  k2: number;
  ca: number;
  vg: number;
  vignetteMidpoint: number;
  focalMin: number;
  focalMax: number;
}

export interface CameraColorProfile {
  id: string;
  maker: string;
  name: string;
  baseProfile: 'standard' | 'portrait' | 'vivid' | 'landscape' | 'flat' | 'mono';
  matrix: [number, number, number]; // cal_rh, cal_rs, cal_st hints
  toneBoost: Record<string, number>;
  description: string;
}

export const EXPANDED_LENS_PROFILES: OpticalLensProfile[] = [
  // Canon RF & EF (20 profiles)
  { id: 'canon_rf_24_70_28', maker: 'Canon', mount: 'RF', match: ['rf 24-70', 'rf24-70', '24-70mm f/2.8l is'], label: 'Canon RF 24-70mm f/2.8L IS USM', dsx: 0.16, k1: -0.022, k2: 0.008, ca: 0.14, vg: 0.22, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 70 },
  { id: 'canon_rf_28_70_20', maker: 'Canon', mount: 'RF', match: ['rf 28-70', 'rf28-70', '28-70mm f/2l'], label: 'Canon RF 28-70mm f/2L USM', dsx: 0.14, k1: -0.019, k2: 0.006, ca: 0.10, vg: 0.24, vignetteMidpoint: 0.48, focalMin: 28, focalMax: 70 },
  { id: 'canon_rf_15_35_28', maker: 'Canon', mount: 'RF', match: ['rf 15-35', 'rf15-35', '15-35mm'], label: 'Canon RF 15-35mm f/2.8L IS USM', dsx: 0.36, k1: -0.048, k2: 0.014, ca: 0.22, vg: 0.28, vignetteMidpoint: 0.44, focalMin: 15, focalMax: 35 },
  { id: 'canon_rf_70_200_28', maker: 'Canon', mount: 'RF', match: ['rf 70-200', 'rf70-200', '70-200mm f/2.8'], label: 'Canon RF 70-200mm f/2.8L IS USM', dsx: -0.07, k1: 0.014, k2: -0.003, ca: 0.11, vg: 0.16, vignetteMidpoint: 0.58, focalMin: 70, focalMax: 200 },
  { id: 'canon_rf_50_12', maker: 'Canon', mount: 'RF', match: ['rf 50mm f/1.2', 'rf50 1.2', 'rf50mm'], label: 'Canon RF 50mm f/1.2L USM', dsx: 0.05, k1: -0.009, k2: 0.002, ca: 0.12, vg: 0.24, vignetteMidpoint: 0.46, focalMin: 50, focalMax: 50 },
  { id: 'canon_rf_85_12', maker: 'Canon', mount: 'RF', match: ['rf 85mm', 'rf85', '85mm f/1.2'], label: 'Canon RF 85mm f/1.2L USM', dsx: -0.04, k1: 0.008, k2: -0.001, ca: 0.09, vg: 0.21, vignetteMidpoint: 0.49, focalMin: 85, focalMax: 85 },
  { id: 'canon_rf_35_18', maker: 'Canon', mount: 'RF', match: ['rf 35mm', 'rf35', '35mm f/1.8'], label: 'Canon RF 35mm f/1.8 Macro IS STM', dsx: 0.19, k1: -0.028, k2: 0.007, ca: 0.16, vg: 0.23, vignetteMidpoint: 0.47, focalMin: 35, focalMax: 35 },
  { id: 'canon_rf_14_35_40', maker: 'Canon', mount: 'RF', match: ['rf 14-35', '14-35mm'], label: 'Canon RF 14-35mm f/4L IS USM', dsx: 0.44, k1: -0.062, k2: 0.019, ca: 0.24, vg: 0.30, vignetteMidpoint: 0.42, focalMin: 14, focalMax: 35 },
  { id: 'canon_rf_100_500', maker: 'Canon', mount: 'RF', match: ['100-500', 'rf 100-500'], label: 'Canon RF 100-500mm f/4.5-7.1L IS', dsx: -0.09, k1: 0.018, k2: -0.004, ca: 0.13, vg: 0.18, vignetteMidpoint: 0.56, focalMin: 100, focalMax: 500 },
  { id: 'canon_ef_24_70_ii', maker: 'Canon', mount: 'EF', match: ['ef 24-70', 'ef24-70', '24-70'], label: 'Canon EF 24-70mm f/2.8L II USM', dsx: 0.15, k1: -0.021, k2: 0.006, ca: 0.17, vg: 0.19, vignetteMidpoint: 0.51, focalMin: 24, focalMax: 70 },
  { id: 'canon_ef_16_35_iii', maker: 'Canon', mount: 'EF', match: ['ef 16-35', '16-35mm f/2.8l iii'], label: 'Canon EF 16-35mm f/2.8L III USM', dsx: 0.29, k1: -0.039, k2: 0.011, ca: 0.20, vg: 0.24, vignetteMidpoint: 0.46, focalMin: 16, focalMax: 35 },
  { id: 'canon_ef_50_14', maker: 'Canon', mount: 'EF', match: ['ef 50mm f/1.4', '50mm f/1.4'], label: 'Canon EF 50mm f/1.4 USM', dsx: 0.07, k1: -0.012, k2: 0.003, ca: 0.19, vg: 0.21, vignetteMidpoint: 0.49, focalMin: 50, focalMax: 50 },
  { id: 'canon_ef_85_14', maker: 'Canon', mount: 'EF', match: ['ef 85mm', '85mm f/1.4l'], label: 'Canon EF 85mm f/1.4L IS USM', dsx: -0.03, k1: 0.007, k2: -0.001, ca: 0.12, vg: 0.19, vignetteMidpoint: 0.52, focalMin: 85, focalMax: 85 },
  { id: 'canon_ef_100_28_macro', maker: 'Canon', mount: 'EF', match: ['100mm f/2.8l macro', 'rf 100mm f/2.8'], label: 'Canon 100mm f/2.8L Macro IS USM', dsx: -0.02, k1: 0.004, k2: 0.0, ca: 0.08, vg: 0.15, vignetteMidpoint: 0.55, focalMin: 100, focalMax: 100 },
  { id: 'canon_rfs_18_45', maker: 'Canon', mount: 'RF-S', match: ['18-45', 'rf-s 18-45', '18-150'], label: 'Canon RF-S 18-45mm IS STM', dsx: 0.31, k1: -0.044, k2: 0.015, ca: 0.22, vg: 0.27, vignetteMidpoint: 0.43, focalMin: 18, focalMax: 45 },

  // Sony FE & E-Mount (20 profiles)
  { id: 'sony_fe_24_70_gm2', maker: 'Sony', mount: 'FE', match: ['fe 24-70mm f2.8 gm ii', '24-70 gm ii', 'fe 24-70', 'sel2470gm'], label: 'Sony FE 24-70mm f/2.8 GM II', dsx: 0.18, k1: -0.025, k2: 0.007, ca: 0.11, vg: 0.20, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 70 },
  { id: 'sony_fe_16_35_gm2', maker: 'Sony', mount: 'FE', match: ['fe 16-35', 'sel1635gm', '16-35mm f2.8'], label: 'Sony FE 16-35mm f/2.8 GM II', dsx: 0.34, k1: -0.046, k2: 0.013, ca: 0.20, vg: 0.26, vignetteMidpoint: 0.45, focalMin: 16, focalMax: 35 },
  { id: 'sony_fe_12_24_gm', maker: 'Sony', mount: 'FE', match: ['12-24', 'sel1224gm'], label: 'Sony FE 12-24mm f/2.8 GM', dsx: 0.46, k1: -0.065, k2: 0.021, ca: 0.23, vg: 0.31, vignetteMidpoint: 0.41, focalMin: 12, focalMax: 24 },
  { id: 'sony_fe_70_200_gm2', maker: 'Sony', mount: 'FE', match: ['70-200', 'sel70200gm'], label: 'Sony FE 70-200mm f/2.8 GM OSS II', dsx: -0.08, k1: 0.016, k2: -0.004, ca: 0.10, vg: 0.15, vignetteMidpoint: 0.58, focalMin: 70, focalMax: 200 },
  { id: 'sony_fe_50_12_gm', maker: 'Sony', mount: 'FE', match: ['fe 50mm f1.2', 'sel50f12gm', '50mm f1.2 gm'], label: 'Sony FE 50mm f/1.2 GM', dsx: 0.04, k1: -0.008, k2: 0.002, ca: 0.09, vg: 0.22, vignetteMidpoint: 0.48, focalMin: 50, focalMax: 50 },
  { id: 'sony_fe_50_14_gm', maker: 'Sony', mount: 'FE', match: ['fe 50mm f1.4', 'sel50f14gm'], label: 'Sony FE 50mm f/1.4 GM', dsx: 0.05, k1: -0.009, k2: 0.002, ca: 0.10, vg: 0.21, vignetteMidpoint: 0.49, focalMin: 50, focalMax: 50 },
  { id: 'sony_fe_35_14_gm', maker: 'Sony', mount: 'FE', match: ['fe 35mm f1.4', 'sel35f14gm', '35mm gm'], label: 'Sony FE 35mm f/1.4 GM', dsx: 0.12, k1: -0.018, k2: 0.004, ca: 0.11, vg: 0.23, vignetteMidpoint: 0.47, focalMin: 35, focalMax: 35 },
  { id: 'sony_fe_85_14_gm', maker: 'Sony', mount: 'FE', match: ['fe 85mm f1.4', 'sel85f14gm', '85mm gm'], label: 'Sony FE 85mm f/1.4 GM II', dsx: -0.04, k1: 0.007, k2: -0.001, ca: 0.10, vg: 0.20, vignetteMidpoint: 0.50, focalMin: 85, focalMax: 85 },
  { id: 'sony_fe_24_14_gm', maker: 'Sony', mount: 'FE', match: ['fe 24mm f1.4', 'sel24f14gm'], label: 'Sony FE 24mm f/1.4 GM', dsx: 0.21, k1: -0.031, k2: 0.009, ca: 0.14, vg: 0.25, vignetteMidpoint: 0.45, focalMin: 24, focalMax: 24 },
  { id: 'sony_fe_135_18_gm', maker: 'Sony', mount: 'FE', match: ['135mm f1.8', 'sel135f18gm'], label: 'Sony FE 135mm f/1.8 GM', dsx: -0.05, k1: 0.010, k2: -0.002, ca: 0.07, vg: 0.17, vignetteMidpoint: 0.54, focalMin: 135, focalMax: 135 },
  { id: 'sony_fe_20_70_4', maker: 'Sony', mount: 'FE', match: ['20-70', 'sel2070g'], label: 'Sony FE 20-70mm f/4 G', dsx: 0.29, k1: -0.040, k2: 0.012, ca: 0.15, vg: 0.24, vignetteMidpoint: 0.46, focalMin: 20, focalMax: 70 },
  { id: 'sony_fe_200_600_g', maker: 'Sony', mount: 'FE', match: ['200-600', 'sel200600g'], label: 'Sony FE 200-600mm f/5.6-6.3 G OSS', dsx: -0.10, k1: 0.020, k2: -0.005, ca: 0.12, vg: 0.19, vignetteMidpoint: 0.57, focalMin: 200, focalMax: 600 },
  { id: 'sony_zeiss_55_18', maker: 'Sony', mount: 'FE', match: ['55mm f1.8', 'sel55f18z', 'sonnar'], label: 'Sony Zeiss Sonnar T* FE 55mm f/1.8 ZA', dsx: 0.03, k1: -0.006, k2: 0.001, ca: 0.16, vg: 0.19, vignetteMidpoint: 0.50, focalMin: 55, focalMax: 55 },
  { id: 'sony_e_16_55_28', maker: 'Sony', mount: 'E', match: ['e 16-55', 'sel1655g'], label: 'Sony E 16-55mm f/2.8 G', dsx: 0.25, k1: -0.036, k2: 0.011, ca: 0.18, vg: 0.23, vignetteMidpoint: 0.46, focalMin: 16, focalMax: 55 },
  { id: 'sony_e_11_18', maker: 'Sony', mount: 'E', match: ['11mm f1.8', 'sel11f18'], label: 'Sony E 11mm f/1.8', dsx: 0.39, k1: -0.055, k2: 0.017, ca: 0.21, vg: 0.26, vignetteMidpoint: 0.43, focalMin: 11, focalMax: 11 },

  // Nikon Z & F (16 profiles)
  { id: 'nikon_z_24_70_28', maker: 'Nikon', mount: 'Z', match: ['nikkor z 24-70', 'z 24-70mm f/2.8', 'z24-70'], label: 'NIKKOR Z 24-70mm f/2.8 S', dsx: 0.15, k1: -0.020, k2: 0.006, ca: 0.11, vg: 0.19, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 70 },
  { id: 'nikon_z_24_120_4', maker: 'Nikon', mount: 'Z', match: ['24-120', 'z 24-120'], label: 'NIKKOR Z 24-120mm f/4 S', dsx: 0.20, k1: -0.028, k2: 0.008, ca: 0.14, vg: 0.21, vignetteMidpoint: 0.49, focalMin: 24, focalMax: 120 },
  { id: 'nikon_z_14_24_28', maker: 'Nikon', mount: 'Z', match: ['14-24', 'z 14-24'], label: 'NIKKOR Z 14-24mm f/2.8 S', dsx: 0.38, k1: -0.052, k2: 0.016, ca: 0.18, vg: 0.27, vignetteMidpoint: 0.43, focalMin: 14, focalMax: 24 },
  { id: 'nikon_z_70_200_28', maker: 'Nikon', mount: 'Z', match: ['z 70-200', '70-200mm f/2.8 vr s'], label: 'NIKKOR Z 70-200mm f/2.8 VR S', dsx: -0.06, k1: 0.013, k2: -0.003, ca: 0.09, vg: 0.16, vignetteMidpoint: 0.57, focalMin: 70, focalMax: 200 },
  { id: 'nikon_z_50_12', maker: 'Nikon', mount: 'Z', match: ['z 50mm f/1.2', '50mm f/1.2 s'], label: 'NIKKOR Z 50mm f/1.2 S', dsx: 0.03, k1: -0.006, k2: 0.001, ca: 0.08, vg: 0.20, vignetteMidpoint: 0.48, focalMin: 50, focalMax: 50 },
  { id: 'nikon_z_50_18', maker: 'Nikon', mount: 'Z', match: ['z 50mm f/1.8', '50mm f/1.8 s'], label: 'NIKKOR Z 50mm f/1.8 S', dsx: 0.04, k1: -0.008, k2: 0.002, ca: 0.10, vg: 0.18, vignetteMidpoint: 0.51, focalMin: 50, focalMax: 50 },
  { id: 'nikon_z_85_12', maker: 'Nikon', mount: 'Z', match: ['z 85mm', '85mm f/1.2 s', '85mm f/1.8 s'], label: 'NIKKOR Z 85mm f/1.2 S', dsx: -0.03, k1: 0.006, k2: -0.001, ca: 0.08, vg: 0.19, vignetteMidpoint: 0.50, focalMin: 85, focalMax: 85 },
  { id: 'nikon_z_135_18_plena', maker: 'Nikon', mount: 'Z', match: ['plena', '135mm f/1.8 s'], label: 'NIKKOR Z 135mm f/1.8 S Plena', dsx: -0.04, k1: 0.008, k2: -0.002, ca: 0.06, vg: 0.14, vignetteMidpoint: 0.58, focalMin: 135, focalMax: 135 },
  { id: 'nikon_z_28_400', maker: 'Nikon', mount: 'Z', match: ['28-400', '24-200'], label: 'NIKKOR Z Superzoom', dsx: 0.24, k1: -0.033, k2: 0.010, ca: 0.21, vg: 0.24, vignetteMidpoint: 0.46, focalMin: 24, focalMax: 400 },
  { id: 'nikon_f_24_70_28', maker: 'Nikon', mount: 'F', match: ['af-s nikkor 24-70', '24-70mm f/2.8e'], label: 'NIKKOR AF-S 24-70mm f/2.8E ED VR', dsx: 0.16, k1: -0.022, k2: 0.006, ca: 0.15, vg: 0.20, vignetteMidpoint: 0.51, focalMin: 24, focalMax: 70 },

  // Fujifilm X & GFX (14 profiles)
  { id: 'fuji_xf_16_55_28', maker: 'Fujifilm', mount: 'X', match: ['xf16-55', '16-55mm'], label: 'FUJINON XF16-55mmF2.8 R LM WR II', dsx: 0.16, k1: -0.022, k2: 0.006, ca: 0.11, vg: 0.16, vignetteMidpoint: 0.52, focalMin: 16, focalMax: 55 },
  { id: 'fuji_xf_18_55', maker: 'Fujifilm', mount: 'X', match: ['xf18-55', '18-55mm'], label: 'FUJINON XF18-55mmF2.8-4 R LM OIS', dsx: 0.18, k1: -0.026, k2: 0.007, ca: 0.14, vg: 0.18, vignetteMidpoint: 0.50, focalMin: 18, focalMax: 55 },
  { id: 'fuji_xf_23_14', maker: 'Fujifilm', mount: 'X', match: ['xf23', '23mm f1.4', 'x100'], label: 'FUJINON XF23mmF1.4 R LM WR', dsx: 0.11, k1: -0.016, k2: 0.004, ca: 0.10, vg: 0.17, vignetteMidpoint: 0.51, focalMin: 23, focalMax: 23 },
  { id: 'fuji_xf_35_14', maker: 'Fujifilm', mount: 'X', match: ['xf35', 'xf33', '35mm f1.4'], label: 'FUJINON XF35mmF1.4 R', dsx: 0.05, k1: -0.008, k2: 0.002, ca: 0.12, vg: 0.19, vignetteMidpoint: 0.49, focalMin: 35, focalMax: 35 },
  { id: 'fuji_xf_56_12', maker: 'Fujifilm', mount: 'X', match: ['xf56', '56mm f1.2'], label: 'FUJINON XF56mmF1.2 R WR', dsx: -0.03, k1: 0.006, k2: -0.001, ca: 0.11, vg: 0.19, vignetteMidpoint: 0.50, focalMin: 56, focalMax: 56 },
  { id: 'fuji_xf_10_24', maker: 'Fujifilm', mount: 'X', match: ['xf10-24', '10-24mm'], label: 'FUJINON XF10-24mmF4 R OIS WR', dsx: 0.36, k1: -0.049, k2: 0.015, ca: 0.19, vg: 0.25, vignetteMidpoint: 0.44, focalMin: 10, focalMax: 24 },
  { id: 'fuji_xf_50_140', maker: 'Fujifilm', mount: 'X', match: ['xf50-140', '50-140mm'], label: 'FUJINON XF50-140mmF2.8 R LM OIS WR', dsx: -0.06, k1: 0.012, k2: -0.003, ca: 0.10, vg: 0.16, vignetteMidpoint: 0.56, focalMin: 50, focalMax: 140 },
  { id: 'fuji_gf_80_17', maker: 'Fujifilm', mount: 'GFX', match: ['gf80', 'gf110', 'gf55', 'gf45'], label: 'FUJINON GF Medium Format Optics', dsx: 0.02, k1: -0.004, k2: 0.001, ca: 0.06, vg: 0.14, vignetteMidpoint: 0.56, focalMin: 45, focalMax: 110 },

  // Leica M / Q / SL (10 profiles)
  { id: 'leica_q3_28_17', maker: 'Leica', mount: 'Fixed', match: ['summilux 28', 'leica q', 'q2', 'q3'], label: 'Leica Summilux 28mm f/1.7 ASPH', dsx: 0.19, k1: -0.027, k2: 0.007, ca: 0.09, vg: 0.21, vignetteMidpoint: 0.48, focalMin: 28, focalMax: 28 },
  { id: 'leica_m_35_14', maker: 'Leica', mount: 'M', match: ['summilux-m 35', 'summicron-m 35', 'leica m'], label: 'Leica Summilux-M 35mm f/1.4 ASPH', dsx: 0.07, k1: -0.011, k2: 0.002, ca: 0.08, vg: 0.22, vignetteMidpoint: 0.46, focalMin: 35, focalMax: 35 },
  { id: 'leica_m_50_14', maker: 'Leica', mount: 'M', match: ['summilux-m 50', 'apo-summicron-m 50', 'noctilux'], label: 'Leica APO-Summicron-M 50mm f/2 ASPH', dsx: 0.02, k1: -0.004, k2: 0.001, ca: 0.04, vg: 0.16, vignetteMidpoint: 0.52, focalMin: 50, focalMax: 50 },
  { id: 'leica_sl_24_70', maker: 'Leica', mount: 'L', match: ['vario-elmarit-sl 24-70', 'vario-elmarit 24-90', 'leica sl'], label: 'Leica Vario-Elmarit-SL 24-70mm f/2.8', dsx: 0.16, k1: -0.022, k2: 0.006, ca: 0.08, vg: 0.18, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 90 },

  // Sigma Art & Contemporary + Tamron + Third Party (16 profiles)
  { id: 'sigma_art_24_70_ii', maker: 'Sigma', mount: 'E/L', match: ['sigma 24-70', '24-70mm f2.8 dg dn'], label: 'Sigma 24-70mm f/2.8 DG DN II Art', dsx: 0.17, k1: -0.024, k2: 0.007, ca: 0.13, vg: 0.21, vignetteMidpoint: 0.50, focalMin: 24, focalMax: 70 },
  { id: 'sigma_art_35_14', maker: 'Sigma', mount: 'E/L/EF', match: ['sigma 35mm', '35mm f1.4 dg dn', '35mm f1.2'], label: 'Sigma 35mm f/1.4 DG DN Art', dsx: 0.10, k1: -0.015, k2: 0.004, ca: 0.13, vg: 0.22, vignetteMidpoint: 0.47, focalMin: 35, focalMax: 35 },
  { id: 'sigma_art_50_14', maker: 'Sigma', mount: 'E/L', match: ['sigma 50mm', '50mm f1.4 dg dn', '50mm f1.2'], label: 'Sigma 50mm f/1.4 DG DN Art', dsx: 0.05, k1: -0.009, k2: 0.002, ca: 0.11, vg: 0.20, vignetteMidpoint: 0.49, focalMin: 50, focalMax: 50 },
  { id: 'sigma_art_85_14', maker: 'Sigma', mount: 'E/L', match: ['sigma 85mm', '85mm f1.4 dg dn'], label: 'Sigma 85mm f/1.4 DG DN Art', dsx: -0.04, k1: 0.008, k2: -0.002, ca: 0.09, vg: 0.20, vignetteMidpoint: 0.50, focalMin: 85, focalMax: 85 },
  { id: 'sigma_art_14_24', maker: 'Sigma', mount: 'E/L', match: ['sigma 14-24', '14-24mm f2.8 dg dn'], label: 'Sigma 14-24mm f/2.8 DG DN Art', dsx: 0.35, k1: -0.047, k2: 0.014, ca: 0.19, vg: 0.26, vignetteMidpoint: 0.44, focalMin: 14, focalMax: 24 },
  { id: 'sigma_contemp_18_50', maker: 'Sigma', mount: 'X/E/RF', match: ['18-50mm f2.8 dc dn', 'sigma 18-50'], label: 'Sigma 18-50mm f/2.8 DC DN Contemporary', dsx: 0.27, k1: -0.038, k2: 0.011, ca: 0.17, vg: 0.24, vignetteMidpoint: 0.46, focalMin: 18, focalMax: 50 },
  { id: 'tamron_28_75_g2', maker: 'Tamron', mount: 'E/Z', match: ['tamron 28-75', '28-75mm f/2.8', 'a063'], label: 'Tamron 28-75mm f/2.8 Di III VXD G2', dsx: 0.19, k1: -0.026, k2: 0.007, ca: 0.14, vg: 0.21, vignetteMidpoint: 0.49, focalMin: 28, focalMax: 75 },
  { id: 'tamron_35_150_228', maker: 'Tamron', mount: 'E/Z', match: ['35-150', 'tamron 35-150', 'a058'], label: 'Tamron 35-150mm f/2-2.8 Di III VXD', dsx: 0.11, k1: -0.015, k2: 0.004, ca: 0.13, vg: 0.19, vignetteMidpoint: 0.51, focalMin: 35, focalMax: 150 },
  { id: 'tamron_17_28_28', maker: 'Tamron', mount: 'E', match: ['17-28', '17-50', 'a046'], label: 'Tamron 17-28mm f/2.8 Di III RXD', dsx: 0.31, k1: -0.042, k2: 0.012, ca: 0.18, vg: 0.24, vignetteMidpoint: 0.45, focalMin: 17, focalMax: 28 },
  { id: 'tamron_70_180_g2', maker: 'Tamron', mount: 'E', match: ['70-180', 'a065'], label: 'Tamron 70-180mm f/2.8 Di III VC VXD G2', dsx: -0.06, k1: 0.012, k2: -0.003, ca: 0.12, vg: 0.17, vignetteMidpoint: 0.55, focalMin: 70, focalMax: 180 },

  // OM System / Olympus / Panasonic Lumix / Hasselblad (12 profiles)
  { id: 'om_12_40_28', maker: 'OM System', mount: 'MFT', match: ['12-40mm', 'm.zuiko 12-40', 'olympus'], label: 'OM System M.Zuiko 12-40mm f/2.8 PRO II', dsx: 0.20, k1: -0.028, k2: 0.008, ca: 0.13, vg: 0.19, vignetteMidpoint: 0.50, focalMin: 12, focalMax: 40 },
  { id: 'om_40_150_28', maker: 'OM System', mount: 'MFT', match: ['40-150mm', 'm.zuiko 40-150'], label: 'OM System M.Zuiko 40-150mm f/2.8 PRO', dsx: -0.05, k1: 0.010, k2: -0.002, ca: 0.10, vg: 0.15, vignetteMidpoint: 0.57, focalMin: 40, focalMax: 150 },
  { id: 'lumix_s_24_70', maker: 'Panasonic', mount: 'L', match: ['lumix s 24-70', 'lumix s 20-60', 'panasonic'], label: 'Panasonic Lumix S PRO 24-70mm f/2.8', dsx: 0.17, k1: -0.023, k2: 0.006, ca: 0.12, vg: 0.18, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 70 },
  { id: 'lumix_s_50_18', maker: 'Panasonic', mount: 'L', match: ['lumix s 50', 'lumix s 35', 'lumix s 85'], label: 'Panasonic Lumix S f/1.8 Prime', dsx: 0.05, k1: -0.009, k2: 0.002, ca: 0.10, vg: 0.18, vignetteMidpoint: 0.50, focalMin: 35, focalMax: 85 },
  { id: 'hasselblad_xcd_55v', maker: 'Hasselblad', mount: 'XCD', match: ['xcd', 'hasselblad', 'x2d'], label: 'Hasselblad XCD 55mm f/2.5 V', dsx: 0.03, k1: -0.005, k2: 0.001, ca: 0.05, vg: 0.12, vignetteMidpoint: 0.58, focalMin: 38, focalMax: 90 },

  // Mobile Computational RAW & Aerial (8 profiles)
  { id: 'iphone_pro_main', maker: 'Apple', mount: 'Mobile', match: ['iphone', 'main camera', '24mm f/1.78'], label: 'Apple iPhone Pro Main 24mm f/1.78', dsx: 0.08, k1: -0.014, k2: 0.003, ca: 0.05, vg: 0.09, vignetteMidpoint: 0.54, focalMin: 24, focalMax: 24 },
  { id: 'iphone_pro_ultrawide', maker: 'Apple', mount: 'Mobile', match: ['ultra wide', '13mm f/2.2'], label: 'Apple iPhone Pro Ultra Wide 13mm', dsx: 0.32, k1: -0.044, k2: 0.013, ca: 0.16, vg: 0.18, vignetteMidpoint: 0.45, focalMin: 13, focalMax: 13 },
  { id: 'samsung_expert_raw', maker: 'Samsung', mount: 'Mobile', match: ['samsung', 'galaxy s2', 'expert raw', 'sm-s9'], label: 'Samsung Galaxy Pro 200MP Wide', dsx: 0.09, k1: -0.015, k2: 0.004, ca: 0.06, vg: 0.10, vignetteMidpoint: 0.53, focalMin: 23, focalMax: 24 },
  { id: 'google_pixel_raw', maker: 'Google', mount: 'Mobile', match: ['pixel', 'gcam'], label: 'Google Pixel Pro Octa-PD Main', dsx: 0.08, k1: -0.013, k2: 0.003, ca: 0.05, vg: 0.09, vignetteMidpoint: 0.54, focalMin: 24, focalMax: 25 },
  { id: 'dji_hasselblad_mavic', maker: 'DJI', mount: 'Aerial', match: ['mavic', 'fc4', 'l2d-20c', 'dji'], label: 'DJI Mavic 3 Pro Hasselblad L2D-20c', dsx: 0.14, k1: -0.020, k2: 0.005, ca: 0.09, vg: 0.15, vignetteMidpoint: 0.52, focalMin: 24, focalMax: 24 },
];

export const CAMERA_COLOR_PROFILES: CameraColorProfile[] = [
  { id: 'adobe_color', maker: 'Universal', name: 'Photorium Pro Color (Adobe Color Parity)', baseProfile: 'standard', matrix: [0.02, 0.08, 0.0], toneBoost: { co: 0.08, vi: 0.10 }, description: 'Balanced rich color & neutral skin fidelity matching Adobe Color' },
  { id: 'canon_faithful', maker: 'Canon', name: 'Canon Picture Style: Faithful', baseProfile: 'portrait', matrix: [0.04, 0.05, -0.02], toneBoost: { co: 0.04, te: 0.05 }, description: 'True-to-light warm skin tones & gentle highlight roll-off' },
  { id: 'canon_landscape', maker: 'Canon', name: 'Canon Picture Style: Landscape', baseProfile: 'landscape', matrix: [-0.04, 0.14, 0.0], toneBoost: { vi: 0.18, co: 0.12 }, description: 'Vibrant greens & deep cobalt skies' },
  { id: 'sony_st', maker: 'Sony', name: 'Sony Creative Look: ST (Standard)', baseProfile: 'standard', matrix: [-0.02, 0.06, 0.0], toneBoost: { co: 0.09, cy: 0.06 }, description: 'Crisp Sony A7/A1 tonal contrast with clean neutrals' },
  { id: 'sony_fl', maker: 'Sony', name: 'Sony Creative Look: FL (Film)', baseProfile: 'flat', matrix: [0.05, -0.08, 0.04], toneBoost: { co: 0.14, bl: 0.12 }, description: 'Matte filmic look with muted blues & lifted shadows' },
  { id: 'sony_scinetone', maker: 'Sony', name: 'Sony S-Cinetone', baseProfile: 'portrait', matrix: [0.03, 0.02, -0.02], toneBoost: { hi: -0.14, sh: 0.12, co: 0.05 }, description: 'Cinema skin softness & smooth highlight knee' },
  { id: 'nikon_natural', maker: 'Nikon', name: 'Nikon Picture Control: Rich Tone Portrait', baseProfile: 'portrait', matrix: [0.03, 0.07, -0.03], toneBoost: { sh: 0.10, vi: 0.06 }, description: 'Clean Nikon Z8/Z9 tonal gradation without clipping' },
  { id: 'fuji_provia', maker: 'Fujifilm', name: 'Fujifilm Film Sim: PROVIA / Standard', baseProfile: 'standard', matrix: [0.01, 0.09, 0.0], toneBoost: { co: 0.07, vi: 0.09 }, description: 'Crisp documentary slide film accuracy' },
  { id: 'fuji_classic_chrome', maker: 'Fujifilm', name: 'Fujifilm Film Sim: Classic Chrome', baseProfile: 'flat', matrix: [0.07, -0.16, 0.05], toneBoost: { co: 0.16, sa: -0.14, sh: -0.08 }, description: 'Iconic magazine-reportage muted cyan/red palette' },
  { id: 'fuji_velvia', maker: 'Fujifilm', name: 'Fujifilm Film Sim: Velvia / Vivid', baseProfile: 'vivid', matrix: [-0.03, 0.24, 0.0], toneBoost: { co: 0.18, vi: 0.22 }, description: 'High-impact landscape slide film saturation' },
  { id: 'fuji_astia', maker: 'Fujifilm', name: 'Fujifilm Film Sim: ASTIA / Soft', baseProfile: 'portrait', matrix: [0.04, 0.06, -0.02], toneBoost: { co: -0.04, sh: 0.08 }, description: 'Soft contrast fashion & portrait color science' },
  { id: 'fuji_classic_neg', maker: 'Fujifilm', name: 'Fujifilm Film Sim: Classic Neg', baseProfile: 'landscape', matrix: [0.09, -0.10, 0.07], toneBoost: { co: 0.20, bl: -0.08, te: 0.08 }, description: 'Superia 100 hard contrast with amber highlights & teal shadows' },
  { id: 'fuji_acros', maker: 'Fujifilm', name: 'Fujifilm Film Sim: ACROS + R Filter', baseProfile: 'mono', matrix: [0.0, -1.0, 0.02], toneBoost: { sa: -1.0, co: 0.24, sh: 0.06 }, description: 'Fine silver-halide monochrome with micro-contrast' },
  { id: 'leica_look', maker: 'Leica', name: 'Leica Natural M-Color Science', baseProfile: 'standard', matrix: [0.04, 0.04, 0.03], toneBoost: { co: 0.14, hi: -0.10, sh: -0.06 }, description: 'Signature European micro-contrast & deep blacks' },
  { id: 'hasselblad_hncs', maker: 'Hasselblad', name: 'Hasselblad Natural Color Solution (HNCS)', baseProfile: 'portrait', matrix: [0.01, 0.03, 0.0], toneBoost: { co: 0.04, hi: -0.12, vi: 0.08 }, description: '16-bit medium-format smooth natural transitions' },
  { id: 'kodak_portra_400', maker: 'Kodak Film', name: 'Kodak Portra 400 Emulation', baseProfile: 'portrait', matrix: [0.05, 0.04, -0.03], toneBoost: { te: 0.08, hi: -0.15, sh: 0.14, bl: 0.08 }, description: 'Luminous warm skin & pastel latitude' },
  { id: 'kodak_trix_400', maker: 'Kodak Film', name: 'Kodak Tri-X 400 B&W', baseProfile: 'mono', matrix: [0.0, -1.0, 0.0], toneBoost: { sa: -1.0, co: 0.30, gr: 0.18 }, description: 'Classic punchy photojournalism grain & blacks' },
];

export interface ParsedLcpResult {
  format: 'adobe-lcp' | 'lensfun-xml' | 'json-profile';
  lensModel: string;
  lensMake: string;
  cameraMake: string;
  cameraModel: string;
  profileName: string;
  filename: string;
  focalLengthMm: number;
  apertureValue: number;
  dsx: number;
  k1: number;
  k2: number;
  vg: number;
  ca: number;
  vignetteMidpoint: number;
  source: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function extractXmlTagOrAttr(xml: string, key: string): string | null {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const attrRe = new RegExp(`${esc}\\s*=\\s*"([^"]*)"`, 'i');
  const attrM = attrRe.exec(xml);
  if (attrM) return attrM[1].trim();
  const tagRe = new RegExp(`<${esc}[^>]*>([^<]*)</${esc}>`, 'i');
  const tagM = tagRe.exec(xml);
  return tagM ? tagM[1].trim() : null;
}

export function parseAdobeLcpXml(rawContent: string, filename = 'custom.lcp'): ParsedLcpResult {
  const text = String(rawContent || '').trim();
  if (!text) throw new Error('Empty lens profile file');

  if (text.startsWith('{')) {
    const obj = JSON.parse(text);
    const dsx = clamp(Number(obj.dsx ?? obj.distortion ?? 0), -1, 1);
    const vg = clamp(Number(obj.vg ?? obj.vignetting ?? 0), -1, 1);
    const ca = clamp(Number(obj.ca ?? obj.chromaticAberration ?? 0), 0, 1);
    return {
      format: 'json-profile',
      lensModel: String(obj.lensModel || obj.profileName || filename.replace(/\.[^.]+$/, '')),
      lensMake: String(obj.lensMake || 'Custom'),
      cameraMake: String(obj.cameraMake || ''),
      cameraModel: String(obj.cameraModel || ''),
      profileName: String(obj.profileName || obj.lensModel || filename),
      filename,
      focalLengthMm: Number(obj.focalLength || 50),
      apertureValue: Number(obj.aperture || 2.8),
      dsx,
      k1: Number(obj.k1 || -dsx * 0.14),
      k2: Number(obj.k2 || dsx * 0.04),
      vg,
      ca,
      vignetteMidpoint: Number(obj.vignetteMidpoint || 0.5),
      source: 'Custom JSON Profile',
    };
  }

  // Adobe .LCP XML format (<rdf:RDF> with stCamera:* tags)
  if (text.includes('stCamera:') || text.includes('RadialDistortParam1') || text.includes('VignetteModelParam1')) {
    const lensModel =
      extractXmlTagOrAttr(text, 'stCamera:Lens') ||
      extractXmlTagOrAttr(text, 'stCamera:LensInfo') ||
      extractXmlTagOrAttr(text, 'stCamera:LensPrettyName') ||
      filename.replace(/\.lcp$/i, '');
    const lensMake =
      extractXmlTagOrAttr(text, 'stCamera:Make') ||
      extractXmlTagOrAttr(text, 'tiff:Make') ||
      'Adobe LCP';
    const cameraMake = extractXmlTagOrAttr(text, 'stCamera:CameraPrettyName') || lensMake;
    const cameraModel = extractXmlTagOrAttr(text, 'stCamera:Model') || extractXmlTagOrAttr(text, 'stCamera:UniqueCameraModel') || '';
    const profileName = extractXmlTagOrAttr(text, 'stCamera:ProfileName') || `${lensMake} ${lensModel}`.trim();

    const k1 = Number(extractXmlTagOrAttr(text, 'stCamera:RadialDistortParam1') || '0');
    const k2 = Number(extractXmlTagOrAttr(text, 'stCamera:RadialDistortParam2') || '0');
    const v1 = Number(extractXmlTagOrAttr(text, 'stCamera:VignetteModelParam1') || '0');
    const v2 = Number(extractXmlTagOrAttr(text, 'stCamera:VignetteModelParam2') || '0');
    const rg = Number(extractXmlTagOrAttr(text, 'stCamera:ChromaticRedGreenModelParam1') || extractXmlTagOrAttr(text, 'stCamera:ScaleFactor') || '0');
    const focalLengthMm = Number(extractXmlTagOrAttr(text, 'stCamera:FocalLength') || '50') || 50;
    const apertureValue = Number(extractXmlTagOrAttr(text, 'stCamera:ApertureValue') || '2.8') || 2.8;

    // Adobe k1 is negative for barrel distortion -> Photorium positive dsx corrects barrel distortion
    const dsx = clamp(Math.round((-k1 * 6.5 - k2 * 1.2) * 1000) / 1000, -1, 1);
    const vg = clamp(Math.round((Math.abs(v1) * 0.45 + Math.abs(v2) * 0.15) * 1000) / 1000, -1, 1);
    const ca = clamp(Math.round(Math.abs(rg) > 0.5 ? Math.abs(rg - 1) * 20 : Math.abs(rg) * 15 * 1000) / 1000, 0, 1);

    return {
      format: 'adobe-lcp',
      lensModel,
      lensMake,
      cameraMake,
      cameraModel,
      profileName,
      filename,
      focalLengthMm,
      apertureValue,
      dsx,
      k1: Number.isFinite(k1) ? k1 : 0,
      k2: Number.isFinite(k2) ? k2 : 0,
      vg,
      ca: Number.isFinite(ca) ? ca : 0.12,
      vignetteMidpoint: 0.5,
      source: 'Adobe .LCP XML',
    };
  }

  // Lensfun XML format
  if (text.includes('<lensdatabase') || text.includes('<calibration') || text.includes('<distortion')) {
    const maker = extractXmlTagOrAttr(text, 'maker') || 'Lensfun';
    const model = extractXmlTagOrAttr(text, 'model') || filename.replace(/\.xml$/i, '');
    const distM = /<distortion\b([^>]*)/i.exec(text);
    const vigM = /<vignetting\b([^>]*)/i.exec(text);
    const distAttrs = distM ? distM[1] : '';
    const vigAttrs = vigM ? vigM[1] : '';

    const k1 = Number(extractXmlTagOrAttr(distAttrs, 'k1') || extractXmlTagOrAttr(distAttrs, 'a') || '0');
    const k2 = Number(extractXmlTagOrAttr(distAttrs, 'k2') || extractXmlTagOrAttr(distAttrs, 'b') || '0');
    const vk1 = Number(extractXmlTagOrAttr(vigAttrs, 'k1') || '0');
    const focal = Number(extractXmlTagOrAttr(distAttrs, 'focal') || '50') || 50;

    const dsx = clamp(Math.round(-k1 * 6.5 * 1000) / 1000, -1, 1);
    const vg = clamp(Math.round(Math.abs(vk1) * 0.5 * 1000) / 1000, -1, 1);

    return {
      format: 'lensfun-xml',
      lensModel: model,
      lensMake: maker,
      cameraMake: maker,
      cameraModel: '',
      profileName: `${maker} ${model}`.trim(),
      filename,
      focalLengthMm: focal,
      apertureValue: 2.8,
      dsx,
      k1,
      k2,
      vg,
      ca: 0.14,
      vignetteMidpoint: 0.5,
      source: 'Lensfun XML',
    };
  }

  throw new Error('Unrecognized profile format. Provide an Adobe .lcp XML, Lensfun XML, or JSON lens profile.');
}

export function matchOpticalLensProfile(camera = '', lens = '', focal = 0): {
  matched: boolean;
  profile: OpticalLensProfile;
} {
  const hay = `${camera} ${lens}`.toLowerCase().trim();
  const f = Number(focal) || 0;

  let best: OpticalLensProfile | null = null;
  let bestScore = 0;

  for (const p of EXPANDED_LENS_PROFILES) {
    let score = 0;
    const makerHit = p.maker && hay.includes(p.maker.toLowerCase());
    if (makerHit) score += 2;
    for (const token of p.match) {
      if (hay.includes(token.toLowerCase())) {
        score += 10 + token.length * 0.25;
      }
    }
    if (f > 0 && f >= p.focalMin && f <= p.focalMax) {
      score += 1.5;
    }
    if (score >= 10 && score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  if (best) {
    return { matched: true, profile: best };
  }

  if (f > 0 && f <= 24) {
    return {
      matched: false,
      profile: {
        id: 'auto_wide',
        maker: 'Generic',
        mount: 'Universal',
        match: [],
        label: `Wide Angle Optical Profile (${Math.round(f)}mm)`,
        dsx: 0.28,
        k1: -0.038,
        k2: 0.011,
        ca: 0.20,
        vg: 0.22,
        vignetteMidpoint: 0.46,
        focalMin: 10,
        focalMax: 24,
      },
    };
  }

  if (f >= 70) {
    return {
      matched: false,
      profile: {
        id: 'auto_tele',
        maker: 'Generic',
        mount: 'Universal',
        match: [],
        label: `Telephoto Optical Profile (${Math.round(f)}mm)`,
        dsx: -0.06,
        k1: 0.012,
        k2: -0.003,
        ca: 0.12,
        vg: 0.16,
        vignetteMidpoint: 0.56,
        focalMin: 70,
        focalMax: 600,
      },
    };
  }

  return {
    matched: false,
    profile: {
      id: 'auto_std',
      maker: 'Generic',
      mount: 'Universal',
      match: [],
      label: 'Standard Optical Correction',
      dsx: 0.10,
      k1: -0.015,
      k2: 0.004,
      ca: 0.12,
      vg: 0.14,
      vignetteMidpoint: 0.52,
      focalMin: 25,
      focalMax: 69,
    },
  };
}
