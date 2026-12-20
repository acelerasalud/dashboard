export const TICKET_EUR = 4000;

export type AcquisitionMetrics = {
  readonly llamadasCount: number;
  readonly cierresCount: number;
  readonly dineroInvertidoEur: number;
  readonly costePorLlamadaEur: number | null;
  readonly costePorLlamadaRelativoPct: number | null;
  readonly cacEur: number | null;
  readonly cacRelativoPct: number | null;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function positiveDivisor(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** Coste por llamada = inversión / llamadas. `null` si inversión o llamadas son 0. */
export function computeCostePorLlamada(inversionEur: number, llamadasCount: number): number | null {
  if (!positiveDivisor(inversionEur) || !positiveDivisor(llamadasCount)) {
    return null;
  }
  return round2(inversionEur / llamadasCount);
}

/** CAC = inversión / cierres. `null` si inversión o cierres son 0. */
export function computeCac(inversionEur: number, cierresCount: number): number | null {
  if (!positiveDivisor(inversionEur) || !positiveDivisor(cierresCount)) {
    return null;
  }
  return round2(inversionEur / cierresCount);
}

/** Relativo sobre el ticket de 4.000 €: (importe / 4000) × 100. */
export function computeRelativoSobreTicket(
  amountEur: number | null | undefined,
  ticketEur = TICKET_EUR,
): number | null {
  if (amountEur === null || amountEur === undefined || !Number.isFinite(amountEur) || !positiveDivisor(ticketEur)) {
    return null;
  }
  return round2((amountEur / ticketEur) * 100);
}

export function resolveAcquisitionMetrics(input: {
  llamadasCount: number;
  cierresCount: number;
  dineroInvertidoEur: number;
  costePorLlamadaEur?: number | null;
  costePorLlamadaRelativoPct?: number | null;
  cacEur?: number | null;
  cacRelativoPct?: number | null;
}): AcquisitionMetrics {
  const costePorLlamadaEur =
    input.costePorLlamadaEur !== undefined
      ? input.costePorLlamadaEur
      : computeCostePorLlamada(input.dineroInvertidoEur, input.llamadasCount);
  const cacEur =
    input.cacEur !== undefined ? input.cacEur : computeCac(input.dineroInvertidoEur, input.cierresCount);
  return {
    llamadasCount: input.llamadasCount,
    cierresCount: input.cierresCount,
    dineroInvertidoEur: input.dineroInvertidoEur,
    costePorLlamadaEur,
    costePorLlamadaRelativoPct:
      input.costePorLlamadaRelativoPct !== undefined
        ? input.costePorLlamadaRelativoPct
        : computeRelativoSobreTicket(costePorLlamadaEur),
    cacEur,
    cacRelativoPct:
      input.cacRelativoPct !== undefined ? input.cacRelativoPct : computeRelativoSobreTicket(cacEur),
  };
}

export const EMPTY_ACQUISITION: AcquisitionMetrics = {
  llamadasCount: 0,
  cierresCount: 0,
  dineroInvertidoEur: 0,
  costePorLlamadaEur: null,
  costePorLlamadaRelativoPct: null,
  cacEur: null,
  cacRelativoPct: null,
};
