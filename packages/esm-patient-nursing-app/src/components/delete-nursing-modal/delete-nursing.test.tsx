import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { showSnackbar } from '@openmrs/esm-framework';
import { deleteNursingEncounter } from '../../common';
import DeleteNursingModal from './delete-nursing.modal';

vi.mock('../../common', async () => ({
  ...((await vi.importActual('../../common')) as object),
  deleteNursingEncounter: vi.fn(),
  useInvalidateNursingRecords: () => vi.fn(),
}));

const mockDeleteNursingEncounter = vi.mocked(deleteNursingEncounter);
const mockShowSnackbar = vi.mocked(showSnackbar);

function renderModal(props: Partial<React.ComponentProps<typeof DeleteNursingModal>> = {}) {
  const closeDeleteModal = vi.fn();
  render(
    <DeleteNursingModal
      patientUuid="patient-uuid"
      encounterUuid="encounter-uuid"
      closeDeleteModal={closeDeleteModal}
      {...props}
    />,
  );
  return { closeDeleteModal };
}

beforeEach(() => {
  mockDeleteNursingEncounter.mockResolvedValue({} as Awaited<ReturnType<typeof deleteNursingEncounter>>);
});

describe('DeleteNursingModal', () => {
  it('asks about a dressing and other measures record when deleting from that card', async () => {
    const user = userEvent.setup();
    renderModal({ section: 'dressing' });

    expect(screen.getByText('Delete dressing and other measures record')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Are you sure you want to delete this dressing and other measures record? This cannot be undone.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/nursing procedure/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));

    expect(mockDeleteNursingEncounter).toHaveBeenCalledWith('encounter-uuid');
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'success', title: 'Dressing and other measures record deleted' }),
    );
  });

  it('asks about a nursing procedure record when deleting from that card', async () => {
    const user = userEvent.setup();
    renderModal({ section: 'procedures' });

    expect(screen.getByText('Delete nursing procedure record')).toBeInTheDocument();
    expect(
      screen.getByText('Are you sure you want to delete this nursing procedure record? This cannot be undone.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/dressing/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));

    expect(mockShowSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'success', title: 'Nursing procedure record deleted' }),
    );
  });

  it('warns that the other card loses its data when the record holds both', () => {
    renderModal({ section: 'dressing', sharedWithOtherSection: true });

    expect(
      screen.getByText(
        'This record was saved together with nursing procedures, so those nursing procedures will also be deleted.',
      ),
    ).toBeInTheDocument();
  });
});
