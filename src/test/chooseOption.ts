import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

export async function chooseOption(
  user: UserEvent,
  combobox: HTMLElement,
  optionName: string,
): Promise<void> {
  await user.click(combobox)
  const listbox = screen.getByRole('listbox')
  await user.click(within(listbox).getByRole('option', { name: optionName }))
}
