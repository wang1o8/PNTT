import Bat from './Bat'
import Wolf from './Wolf'
import Lord from './Lord'
export const Monster={Bat,Wolf,Lord}
export type MonsterId=keyof typeof Monster
