// 區域：百種麵包店（spec 2.2），正面在 ringRadius.middle、面向中心
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addBakery } from '../buildings/bakery.js'
import { createBuilder, placeColliders } from '../buildings/kit.js'
import { facingCenter } from '../layout.js'

export function createZone() {
  const place = getPlace('bakery')
  const at = facingCenter(worldConfig.ringRadius[place.ring], place.angle, townConfig.bakery.depth)
  const builder = createBuilder()
  builder.begin(at)
  const colliders = placeColliders(addBakery(builder, place), at)
  builder.end()
  const built = builder.build()
  return { object: built.object, colliders, dispose: built.dispose }
}
