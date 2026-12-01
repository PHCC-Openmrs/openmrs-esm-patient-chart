import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import NursingWidget, { type NursingWidgetColumn } from '../nursing-widget/nursing-widget.component';
import { hasProceduresContent, procedureText, type NursingProcedure } from '../common';
import { type NursingRecord } from '../common/types';
import styles from '../nursing-widget/nursing-widget.scss';

interface NursingProceduresOverviewProps {
  patientUuid: string;
  pageSize?: number;
  pageUrl?: string;
  urlLabel?: string;
}

const NursingProceduresOverview: React.FC<NursingProceduresOverviewProps> = ({
  patientUuid,
  pageSize,
  pageUrl,
  urlLabel,
}) => {
  const { t } = useTranslation();

  const columns: Array<NursingWidgetColumn> = useMemo(
    () =>
      [
        { key: 'imInjection', header: t('imInjection', 'IM injection') },
        { key: 'ivInjection', header: t('ivInjection', 'IV injection') },
        { key: 'oral', header: t('oral', 'Oral') },
        { key: 'nebulization', header: t('nebulization', 'Nebulization') },
      ].map(({ key, header }) => ({
        key,
        header,
        render: (record: NursingRecord) => {
          const text = procedureText(record, key as NursingProcedure);
          return text ? <span className={styles.wrappedText}>{text}</span> : '--';
        },
      })),
    [t],
  );

  return (
    <NursingWidget
      patientUuid={patientUuid}
      section="procedures"
      headerTitle={t('nursingProcedures', 'Nursing Procedures')}
      displayText={t('nursingProcedureRecords', 'nursing procedure records')}
      columns={columns}
      hasContent={hasProceduresContent}
      pageSize={pageSize}
      pageUrl={pageUrl}
      urlLabel={urlLabel}
    />
  );
};

export default NursingProceduresOverview;
