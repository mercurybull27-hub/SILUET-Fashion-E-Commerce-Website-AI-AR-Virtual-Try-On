// Permanent asset IDs: a colour belongs to its cut regardless of list length.
export const variants=[
  [0,6],[1,7],[2,8],[3,9],[4,10],[5,11],
  [12,16],[13,17],[14,18],[15,19]
]
const byAsset=new Map(variants.flatMap((pair,index)=>pair.map(id=>[id,index])))
export const styleOf=id=>byAsset.get(id)
export const primary=index=>variants[index][0]
export const colourOf=id=>id===primary(styleOf(id))?1:2
