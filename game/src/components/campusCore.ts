// The five club buildings of «Моя база» that can be moved, turned and put into storage (the arena is the town hall and
// stays in the middle). Shared by the build mode (HockeyBuild, the server's numbers in hockey_base.CORE_FOOTPRINT) and
// the 3D scene (ClubCampusScene), so both agree where a building stands.
//
// w × d: the footprint in cells at rot 0 (rot 1 and 3 swap them, as for placed objects); cx, cz: the default corner
// cell, where every club has the building until it is moved. The default footprint covers exactly the cells the
// building always took (hockey_base.CORE_RECTS).
export type CoreKind = 'sponsor' | 'training' | 'bar' | 'house' | 'car';
export const CORE_KINDS: CoreKind[] = ['sponsor', 'training', 'bar', 'house', 'car'];
export const CORE_FOOTPRINT: Record<CoreKind, { w: number; d: number; cx: number; cz: number; name: string }> = {
  sponsor: { w: 4, d: 4, cx: 33, cz: 34, name: 'Офис спонсора' },
  training: { w: 8, d: 6, cx: 49, cz: 32, name: 'Тренировочная база' },
  bar: { w: 4, d: 3, cx: 34, cz: 50, name: 'Фан-бар' },
  house: { w: 4, d: 4, cx: 48, cz: 49, name: 'Дом' },
  car: { w: 3, d: 3, cx: 53, cz: 50, name: 'Гараж' },
};
