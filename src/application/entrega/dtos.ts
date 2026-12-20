import type {
  DeliveryAlert,
  DeliveryClient,
  DeliveryClientDetail,
  DeliveryGlobalSummary,
  DeliveryMentorSummary,
  MetricBenchmark,
} from "../../domain/entrega/entities";

export type EntregaSnapshot = {
  readonly summary: DeliveryGlobalSummary;
  readonly mentors: readonly DeliveryMentorSummary[];
  readonly clients: readonly DeliveryClient[];
  readonly alerts: readonly DeliveryAlert[];
  readonly benchmarks: readonly MetricBenchmark[];
};

export type { DeliveryClientDetail };
