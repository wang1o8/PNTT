import Town from './Town'
import Forest from './Forest'
import Home from './Home'
export const Area={Town,Forest,Home}
export type AreaId=keyof typeof Area
