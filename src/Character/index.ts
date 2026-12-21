import Van from './Van'
import Dao from './Dao'
import Linh from './Linh'
import Phong from './Phong'
export const Character={Van,Dao,Linh,Phong}
export type CharacterId=keyof typeof Character
