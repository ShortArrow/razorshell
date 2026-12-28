import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { openedOptionsPages, openedTabs, resetStorage, seedCommands } from '../../.storybook/chromemock';
import { defaultKeymap } from '../keymap';
import { TutorialApp } from './tutorial';

const meta: Meta<typeof TutorialApp> = {
  title: 'Tutorial/TutorialApp',
  component: TutorialApp,
  args: { keymap: defaultKeymap },
};

export default meta;

type Story = StoryObj<typeof TutorialApp>;

export const FirstStep: Story = {};

export const CtrlAAdvances: Story = {
  tags: ['@C1.21'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByTestId('tutorial-step')).toHaveTextContent('move cursor to the beginning');
    await userEvent.click(canvas.getByTestId('tutorial-field'));
    await userEvent.keyboard('{Control>}a{/Control}');

    const step = canvas.getByTestId('tutorial-step');
    await expect(step).toHaveTextContent('move cursor to the end');
    await expect(step).toHaveTextContent('Ctrl');
    await expect(within(step).getByText('e')).toBeInTheDocument();
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const ReboundChordTaught: Story = {
  tags: ['@C1.21'],
  args: {
    keymap: defaultKeymap.map((entry) =>
      entry.id === 'move_cursor_to_the_beginning' ? { ...entry, ctrl: false, alt: true, key: 'q' } : entry),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const first = canvas.getByTestId('tutorial-step');
    await expect(first).toHaveTextContent('Alt');
    await expect(within(first).getByText('q')).toBeInTheDocument();
    await userEvent.click(canvas.getByTestId('tutorial-field'));
    await userEvent.keyboard('{Alt>}q{/Alt}');

    await expect(canvas.getByTestId('tutorial-step')).toHaveTextContent('move cursor to the end');
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const ResetRestoresGiven: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByTestId<HTMLInputElement>('tutorial-field');

    await userEvent.click(field);
    await userEvent.keyboard('xyz');
    await expect(field.value).not.toBe('hello world');
    await userEvent.click(canvas.getByTestId('tutorial-reset'));

    await expect(field.value).toBe('hello world');
    await expect([field.selectionStart, field.selectionEnd]).toEqual([11, 11]);
    await expect(canvas.getByTestId('tutorial-step')).toHaveTextContent('move cursor to the beginning');
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const SkippedStepsNamed: Story = {
  tags: ['@C1.21'],
  args: {
    keymap: defaultKeymap.map((entry) =>
      entry.id === 'delete_to_the_end_of_the_line' ? { ...entry, unassigned: true } : entry),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const skipped = canvas.getAllByTestId('tutorial-skipped');
    await expect(skipped).toHaveLength(2);
    await expect(skipped[0]).toHaveTextContent('Skipped: delete to the end of the line (no key assigned)');
    await expect(skipped[1]).toHaveTextContent('Skipped: yank (needs delete to the end of the line)');
    await expect(canvas.getByTestId('tutorial-step')).toHaveTextContent('move cursor to the beginning');
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const NothingSkippedByDefault: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.queryByTestId('tutorial-skipped')).toBeNull();
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

async function passEveryStep(canvas: ReturnType<typeof within>): Promise<void> {
  await userEvent.click(canvas.getByTestId('tutorial-field'));
  await userEvent.keyboard('{Control>}a{/Control}');
  await userEvent.keyboard('{Control>}e{/Control}');
  await userEvent.keyboard('{Alt>}b{/Alt}');
  await userEvent.keyboard('{Control>}k{/Control}');
  await userEvent.keyboard('{Control>}y{/Control}');
}

export const AllStepsDone: Story = {
  tags: ['@C1.21'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await passEveryStep(canvas);

    await expect(canvas.getByTestId('tutorial-done')).toHaveTextContent('Done. Every step passed.');
    await expect(canvas.getByTestId('tutorial-done-check')).toBeVisible();
    const field = canvas.getByTestId<HTMLInputElement>('tutorial-field');
    await expect(field.value).toBe('hello world');
    await expect(field.readOnly).toBe(true);
    await expect(canvas.queryByTestId('tutorial-step')).toBeNull();
    await expect(canvas.queryByTestId('tutorial-reset')).toBeNull();
    const next = canvas.getByTestId('tutorial-next');
    await expect(next).toHaveTextContent('Keymap');
    await expect(next).toHaveTextContent('Rich text editors');
    await expect(next).toHaveTextContent('URL policy');
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const CelebratesOnceWhenDone: Story = {
  tags: ['@C1.21'],
  args: { celebrate: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(args.celebrate).not.toHaveBeenCalled();
    await passEveryStep(canvas);

    await expect(args.celebrate).toHaveBeenCalledTimes(1);
    (document.activeElement as HTMLElement | null)?.blur();
  },
};
export const DoneShowsBrowserShortcuts: Story = {
  loaders: [() => {
    resetStorage();
    seedCommands({ unix_word_rubout: 'Ctrl+W' });
  }],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await passEveryStep(canvas);

    const rubout = canvas.getByTestId('tutorial-command-unix_word_rubout');
    await waitFor(() => expect(rubout).toHaveTextContent('Ctrl+W'));
    await expect(rubout).toHaveTextContent('unix word rubout');
    const transpose = canvas.getByTestId('tutorial-command-transpose_chars');
    await expect(transpose).toHaveTextContent('transpose chars');
    await expect(transpose).toHaveTextContent('—');
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const DoneOpensShortcutsPage: Story = {
  loaders: [() => {
    resetStorage();
  }],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await passEveryStep(canvas);
    await userEvent.click(canvas.getByTestId('tutorial-open-shortcuts'));

    await waitFor(() => expect(openedTabs()).toEqual([{ url: 'chrome://extensions/shortcuts' }]));
    (document.activeElement as HTMLElement | null)?.blur();
  },
};

export const DoneOpensOptionsPage: Story = {
  loaders: [() => {
    resetStorage();
  }],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await passEveryStep(canvas);
    await userEvent.click(canvas.getByTestId('tutorial-open-options'));

    await waitFor(() => expect(openedOptionsPages()).toBe(1));
    (document.activeElement as HTMLElement | null)?.blur();
  },
};
