import { useCallback, useMemo } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { type FetchResponse, openmrsFetch, restBaseUrl, translateFrom } from '@openmrs/esm-framework';
import type { Order, PatientOrderFetchResponse, PriorityOption } from './types';

export type Status = 'ACTIVE' | 'any';
export const careSettingUuid = '6f0c9a92-6f24-11e3-af88-005056821db0';
const patientChartAppModuleName = '@openmrs/esm-patient-chart-app';

export const drugCustomRepresentation =
  'custom:(uuid,dosingType,orderNumber,accessionNumber,' +
  'patient:ref,action,careSetting:ref,previousOrder:ref,dateActivated,scheduledDate,dateStopped,autoExpireDate,' +
  'orderType:ref,encounter:(uuid,display,visit),orderer:(uuid,display,person:(display)),orderReason,orderReasonNonCoded,orderType,urgency,instructions,' +
  'commentToFulfiller,drug:(uuid,display,strength,dosageForm:(display,uuid),concept),dose,doseUnits:ref,' +
  'frequency:ref,asNeeded,asNeededCondition,quantity,quantityUnits:ref,numRefills,dosingInstructions,' +
  'duration,durationUnits:ref,route:ref,brandName,dispenseAsWritten)';

export const orderCustomRepresentation =
  'custom:(uuid,display,orderNumber,accessionNumber,patient,concept,action,careSetting,previousOrder,dateActivated,scheduledDate,dateStopped,autoExpireDate,encounter:(uuid,display,visit),orderer:ref,orderReason,orderReasonNonCoded,orderType,urgency,instructions,commentToFulfiller,fulfillerStatus,fulfillerComment)';

/**
 * The REST API returns a list one page at a time (webservices.rest.maxResultsDefault, 50 unless
 * configured) and says where the rest is in a `next` link; reading only the first page silently
 * dropped the oldest orders once a patient had more than a page of them.
 */
interface PatientOrderPage extends PatientOrderFetchResponse {
  links?: Array<{ rel: string; uri: string }>;
}

/** Asked for explicitly so a long history takes few round trips; well under maxResultsAbsolute (1000). */
const ORDERS_PAGE_SIZE = 100;

/**
 * The server writes its paging links as absolute URLs with the scheme and host it saw, which behind
 * the gateway need not be the browser's, so keep only the part from the REST base on.
 */
function nextOrdersPageUrl(page: PatientOrderPage | undefined): string | null {
  const next = page?.links?.find((link) => link.rel === 'next')?.uri;
  const base = next?.indexOf(restBaseUrl) ?? -1;
  return base < 0 ? null : next.substring(base);
}

async function fetchAllOrders(url: string): Promise<Array<Order>> {
  const orders: Array<Order> = [];
  let pageUrl = `${url}&limit=${ORDERS_PAGE_SIZE}`;
  while (pageUrl) {
    const { data } = await openmrsFetch<PatientOrderPage>(pageUrl);
    orders.push(...(data?.results ?? []));
    pageUrl = nextOrdersPageUrl(data);
  }
  return orders;
}

export function usePatientOrders(
  patientUuid: string,
  status?: Status,
  orderType?: string,
  startDate?: string,
  endDate?: string,
) {
  const { mutate } = useSWRConfig();
  // Never send a server-side status filter. A fulfiller (e.g. the Laboratory app) discontinues
  // the original order as part of marking it COMPLETED/DECLINED, so status=ACTIVE would drop
  // completed orders entirely. We replicate the "ACTIVE" semantics client-side below, but also
  // keep any order that has been through a fulfiller workflow regardless of its stop state.
  // Omitting status (rather than sending status=any) matters: status=any routes the request to
  // the legacy patient-orders lookup, which silently ignores orderTypes, the activated-date
  // range and excludeDiscontinueOrders. Without it the order search handler applies all three
  // and still returns stopped orders.
  const baseOrdersUrl =
    startDate && endDate
      ? `${restBaseUrl}/order?patient=${patientUuid}&careSetting=${careSettingUuid}&v=${orderCustomRepresentation}&activatedOnOrAfterDate=${startDate}&activatedOnOrBeforeDate=${endDate}&excludeDiscontinueOrders=true`
      : `${restBaseUrl}/order?patient=${patientUuid}&careSetting=${careSettingUuid}&v=${orderCustomRepresentation}&excludeDiscontinueOrders=true`;
  const ordersUrl = orderType ? `${baseOrdersUrl}&orderTypes=${orderType}` : baseOrdersUrl;

  // The key stays the plain URL so the prefix match in mutateOrders (and useMutatePatientOrders)
  // still refreshes it; the fetcher adds the page size and walks every page.
  const { data, error, isLoading, isValidating } = useSWR<Array<Order>, Error>(
    patientUuid ? ordersUrl : null,
    fetchAllOrders,
  );

  const mutateOrders = useCallback(
    () =>
      mutate(
        (key) => typeof key === 'string' && key.startsWith(`${restBaseUrl}/order?patient=${patientUuid}`),
        undefined,
        { revalidate: true },
      ),
    [mutate, patientUuid],
  );

  const orders = useMemo(() => {
    const results = data;
    if (!results) {
      return null;
    }
    const filtered =
      status === 'ACTIVE' ? results.filter((order) => !order.dateStopped || !!order.fulfillerStatus) : results;
    return [...filtered].sort((a, b) => new Date(b.dateActivated).getTime() - new Date(a.dateActivated).getTime());
  }, [data, status]);

  return {
    data: orders,
    error,
    isLoading,
    isValidating,
    mutate: mutateOrders,
  };
}

export function getDrugOrderByUuid(orderUuid: string) {
  return openmrsFetch<Order>(`${restBaseUrl}/order/${orderUuid}?v=${drugCustomRepresentation}`);
}

export function useDrugOrderByUuid(orderUuid: string) {
  const { data, error, isLoading } = useSWR<FetchResponse<Order>, Error>(
    orderUuid ? `${restBaseUrl}/order/${orderUuid}?v=${drugCustomRepresentation}` : null,
    openmrsFetch,
  );

  return {
    data: data?.data ?? null,
    error,
    isLoading,
  };
}

// See the Urgency enum in https://github.com/openmrs/openmrs-core/blob/492dcd35b85d48730bd19da48f6db146cc882c22/api/src/main/java/org/openmrs/Order.java
export const priorityOptions: PriorityOption[] = [
  { value: 'ROUTINE', label: translateFrom(patientChartAppModuleName, 'Routine') },
  { value: 'STAT', label: translateFrom(patientChartAppModuleName, 'Stat') },
  { value: 'ON_SCHEDULED_DATE', label: translateFrom(patientChartAppModuleName, 'On scheduled date') },
];
