// 區域：小精靈郵局（spec 2.2），正面在 ringRadius.middle、面向中心（北邊放射路的盡頭）
// 可以進去（spec 7）：雙開門會開，室內在 src/world/interiors/postOffice.js；門口的郵筒、包裹堆進屋後還看得到
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { createDoor } from '../buildings/door.js'
import { createBuilder, createFrame, placeColliders } from '../buildings/kit.js'
import { addPostOffice, addPostOfficeYard, decoratePostOfficeDoor } from '../buildings/postOffice.js'
import { facingCenter } from '../layout.js'

const DOOR_LEAVES = 2 // 雙開門

export function createZone() {
  const place = getPlace('post-office')
  const s = townConfig.postOffice
  const at = facingCenter(worldConfig.ringRadius[place.ring], place.angle, s.depth)
  const builder = createBuilder()
  builder.begin(at)
  const shell = placeColliders(addPostOffice(builder, place, { door: false }), at)
  builder.end()
  const built = builder.build()

  const yardBuilder = createBuilder()
  yardBuilder.begin(at)
  const yardColliders = placeColliders(addPostOfficeYard(yardBuilder), at)
  yardBuilder.end()
  const yard = yardBuilder.build()

  const door = createDoor({ ...s.door, color: styleConfig.town.red, leaves: DOOR_LEAVES, decorate: decoratePostOfficeDoor })
  door.object.position.z = s.depth / 2
  const doorFrame = createFrame(at)
  doorFrame.add(door.object)

  const group = new THREE.Group()
  group.add(built.object, yard.object, doorFrame)
  return {
    object: group,
    colliders: yardColliders,
    entrances: [
      {
        place: 'post-office',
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
      yard.dispose()
      door.dispose()
    },
  }
}
