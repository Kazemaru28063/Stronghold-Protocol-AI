"""Append-only indices for public, player-selected decision context."""

LEGACY_BANDS = (
    'band_amedic', 'band_amiya', 'band_bldsk', 'band_chiave',
    'band_damaztic', 'band_dusk', 'band_duyaoy', 'band_emperor',
    'band_ermengard', 'band_harold', 'band_ioleta', 'band_justin',
    'band_lmlee', 'band_mlyss', 'band_paganini', 'band_pepe',
    'band_pith', 'band_sciurus',
)
BANDS = LEGACY_BANDS + (
    'band_cannot', 'band_cathy', 'band_chen', 'band_clementia',
    'band_doberm', 'band_ducklord', 'band_fang', 'band_humus',
    'band_jesica', 'band_kirara', 'band_lisa', 'band_makiri',
    'band_malkie', 'band_mberry', 'band_mlynar', 'band_narant',
    'band_orchid', 'band_qalaisa', 'band_quintus', 'band_sarkazb',
    'band_vodfox', 'band_yu',
)
ROUTES = (
    'aegir', 'kazimierz', 'kjerag', 'laterano',
    'mixed', 'sargon', 'siracusa', 'victoria',
    'yan',
)
BAND_INDEX = {name: i for i, name in enumerate(BANDS, 1)}
ROUTE_INDEX = {name: i for i, name in enumerate(ROUTES, 1)}
