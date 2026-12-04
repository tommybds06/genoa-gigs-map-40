/// <reference types="npm:@types/react@18.3.1" />

// Codice per confermare un'operazione delicata: l'app oggi non lo chiede.

import * as React from 'npm:react@18.3.1'
import { Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, codice, testo } from './cornice.tsx'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Cornice
    anteprima="Il tuo codice di verifica per Politask"
    titolo="Il tuo codice"
    nota="Il codice scade dopo poco. Non l'hai chiesto tu? Ignora questa email."
  >
    <Text style={testo}>Usa questo codice per confermare che sei tu:</Text>
    <Text style={codice}>{token}</Text>
  </Cornice>
)

export default ReauthenticationEmail
