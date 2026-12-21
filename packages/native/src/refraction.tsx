import type { ReactNode } from 'react'

export type RefractionProps = { radius: number; children: ReactNode }

export function Refraction({ children }: RefractionProps) {
  return <>{children}</>
}
