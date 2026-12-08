// 區域：內圈商店（spec 2.2）：禮物店、甜點店、熱可可攤，正面在 ringRadius.inner、面向廣場
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addCandyShop } from '../buildings/candyShop.js'
import { addCocoaStand } from '../buildings/cocoaStand.js'
import { addGiftShop } from '../buildings/giftShop.js'
import { createBuilder, placeColliders } from '../buildings/kit.js'
import { facingCenter } from '../layout.js'

// 地點 id → 外觀與尺寸
const shops = [
  { place: 'gift-shop', add: addGiftShop, size: () => townConfig.giftShop },
  { place: 'sweets', add: addCandyShop, size: () => townConfig.candyShop },
  { place: 'cocoa', add: addCocoaStand, size: () => townConfig.cocoaStand },
]

export function createZone() {
  const builder = createBuilder()
  const colliders = []
  for (const shop of shops) {
    const place = getPlace(shop.place)
    const at = facingCenter(worldConfig.ringRadius[place.ring], place.angle, shop.size().depth)
    builder.begin(at)
    colliders.push(...placeColliders(shop.add(builder, place), at))
    builder.end()
  }
  const built = builder.build()
  return { object: built.object, colliders, dispose: built.dispose }
}
