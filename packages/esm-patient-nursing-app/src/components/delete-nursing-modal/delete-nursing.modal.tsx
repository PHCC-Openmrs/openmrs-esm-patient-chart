import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type TFunction } from 'i18next';
import { Button, InlineLoading, InlineNotification, ModalBody, ModalFooter, ModalHeader } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import { deleteNursingEncounter, useInvalidateNursingRecords } from '../../common';
import { type NursingFormSection } from '../../constants';

interface DeleteNursingModalProps {
  patientUuid: string;
  encounterUuid: string;
  closeDeleteModal: () => void;
  /** The card the record is being deleted from; the wording names what that card records. */
  section?: NursingFormSection;
  /** The record also holds the other card's data (saved before the cards had separate forms). */
  sharedWithOtherSection?: boolean;
}

/** Title, question, extra warning for shared records, and success message for each card. */
function getDeleteText(t: TFunction, section?: NursingFormSection) {
  if (section === 'dressing') {
    return {
      title: t('deleteDressingRecord', 'Delete dressing and other measures record'),
      confirmation: t(
        'deleteDressingConfirmationText',
        'Are you sure you want to delete this dressing and other measures record? This cannot be undone.',
      ),
      sharedWarning: t(
        'deleteDressingSharedWarning',
        'This record was saved together with nursing procedures, so those nursing procedures will also be deleted.',
      ),
      deleted: t('dressingRecordDeleted', 'Dressing and other measures record deleted'),
    };
  }
  if (section === 'procedures') {
    return {
      title: t('deleteNursingProcedureRecord', 'Delete nursing procedure record'),
      confirmation: t(
        'deleteNursingProcedureConfirmationText',
        'Are you sure you want to delete this nursing procedure record? This cannot be undone.',
      ),
      sharedWarning: t(
        'deleteNursingProcedureSharedWarning',
        'This record was saved together with dressing and other measures, so that dressing and other measures data will also be deleted.',
      ),
      deleted: t('nursingProcedureRecordDeleted', 'Nursing procedure record deleted'),
    };
  }
  return {
    title: t('deleteNursingRecord', 'Delete nursing record'),
    confirmation: t(
      'deleteNursingConfirmationText',
      'Note: Deleting this entry removes every dressing, other measure and nursing procedure recorded alongside it. Are you sure you want to continue?',
    ),
    sharedWarning: null,
    deleted: t('nursingRecordDeleted', 'Nursing record deleted'),
  };
}

const DeleteNursingModal: React.FC<DeleteNursingModalProps> = ({
  encounterUuid,
  patientUuid,
  closeDeleteModal,
  section,
  sharedWithOtherSection = false,
}) => {
  const { t } = useTranslation();
  const [isDeleting, setIsDeleting] = useState(false);
  const invalidateNursingRecords = useInvalidateNursingRecords(patientUuid);
  const text = getDeleteText(t, section);

  const handleDelete = useCallback(() => {
    if (!encounterUuid) {
      showSnackbar({
        isLowContrast: false,
        kind: 'error',
        title: t('errorDeletingNursing', 'Error deleting nursing record'),
        subtitle: t('encounterUuidRequired', 'Encounter UUID is required to delete a nursing record'),
      });
      return;
    }

    setIsDeleting(true);
    deleteNursingEncounter(encounterUuid)
      .then(() => {
        invalidateNursingRecords();
        closeDeleteModal();
        showSnackbar({
          isLowContrast: true,
          kind: 'success',
          title: text.deleted,
        });
      })
      .catch((error) => {
        console.error('Error deleting nursing encounter: ', error);
        showSnackbar({
          isLowContrast: false,
          kind: 'error',
          title: t('errorDeletingNursing', 'Error deleting nursing record'),
          subtitle: error?.message,
        });
      })
      .finally(() => setIsDeleting(false));
  }, [encounterUuid, t, text.deleted, closeDeleteModal, invalidateNursingRecords]);

  return (
    <>
      <ModalHeader closeModal={closeDeleteModal} title={text.title} />
      <ModalBody>
        <p>{text.confirmation}</p>
        {sharedWithOtherSection && text.sharedWarning ? (
          <InlineNotification kind="warning" lowContrast hideCloseButton title="" subtitle={text.sharedWarning} />
        ) : null}
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={closeDeleteModal}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button kind="danger" onClick={handleDelete} disabled={isDeleting}>
          {isDeleting ? (
            <InlineLoading description={t('deleting', 'Deleting') + '...'} />
          ) : (
            <span>{t('delete', 'Delete')}</span>
          )}
        </Button>
      </ModalFooter>
    </>
  );
};

export default DeleteNursingModal;
