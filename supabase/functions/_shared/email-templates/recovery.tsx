/// <reference types="npm:@types/react@18.3.1" />

// Reimposta la password: l'unica email di accesso che l'app manda davvero
// (Auth → «Password dimenticata?»). Il link apre /reimposta-password.

import * as React from 'npm:react@18.3.1'
import { Button, Text } from 'npm:@react-email/components@0.0.22'
import { Cornice, bottone, testo } from './cornice.tsx'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({ siteName, confirmationUrl }: RecoveryEmailProps) => (
  <Cornice
    anteprima={`Scegli una password nuova per ${siteName}`}
    titolo="Reimposta la password"
    nota="Non l'hai chiesto tu? Ignora questa email: la password resta quella di prima."
  >
    <Text style={testo}>
      Hai chiesto di reimpostare la password del tuo account {siteName}. Tocca
      il bottone e scegline una nuova. Il link vale una volta sola.
    </Text>
    <Button style={bottone} href={confirmationUrl}>
      Scegli la nuova password
    </Button>
  </Cornice>
)

export default RecoveryEmail
