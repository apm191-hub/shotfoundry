import { ShotView } from '../components/shot/ShotView'
import { useShots } from '../state/shotStore'

/** Page 1: the most recent shot. */
export function LatestShotPage() {
  const { latest } = useShots()
  return <ShotView shot={latest} eyebrow={`Latest shot · No. ${latest.number}`} />
}
