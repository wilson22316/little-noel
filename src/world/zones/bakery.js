// 區域：百種麵包店（spec 2.2），正面在 ringRadius.middle、面向中心
// 可以進去（spec 7）：雙開門會開，室內在 src/world/interiors/bakery.js
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addBakery, decorateBakeryDoor } from '../buildings/bakery.js'
import { createDoor } from '../buildings/door.js'
import { createBuilder, createFrame, placeColliders } from '../buildings/kit.js'
import { facingCenter } from '../layout.js'

const DOOR_LEAVES = 2 // 雙開門

export function createZone() {
  const place = getPlace('bakery')
  const s = townConfig.bakery
  const at = facingCenter(worldConfig.ringRadius[place.ring], place.angle, s.depth)
  const builder = createBuilder()
  builder.begin(at)
  const shell = placeColliders(addBakery(builder, place, { door: false }), at)
  builder.end()
  const built = builder.build()

  const door = createDoor({ ...s.door, color: styleConfig.town.door, leaves: DOOR_LEAVES, decorate: decorateBakeryDoor })
  door.object.position.z = s.depth / 2
  const doorFrame = createFrame(at)
  doorFrame.add(door.object)

  const group = new THREE.Group()
  group.add(built.object, doorFrame)
  return {
    object: group,
    colliders: [],
    entrances: [
      {
        place: 'bakery',
        at,
        doorway: { x: 0, z: s.depth / 2 },
        door,
        exterior: built.object,
        colliders: shell,
        bounds: { halfWidth: s.width / 2, halfDepth: s.depth / 2, height: s.height + s.roofHeight },
      },
    ],
    dispose() {
      built.dispose()
      door.dispose()
    },
  }
}
