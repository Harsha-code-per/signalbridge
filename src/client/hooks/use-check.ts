import { useEffect, useState } from 'react';
import type { SyntheticEvent } from 'react';
import type { CheckResult } from '../../shared/contracts.js';
import { exampleDistrict, exampleMessage } from '../../shared/example.js';
import { loadExample, runCheck } from '../check-api.js';

export type CheckState =
  | { status: 'idle' | 'checking' }
  | { status: 'error'; message: string }
  | { status: 'complete'; result: CheckResult };

const exampleFailure = 'The archived example could not load. Try opening it again.';
const connectionFailure = 'The check took too long or lost its connection. Try again.';

/** A server-supplied message is a plain Error; timeouts and network failures are not. */
function describeFailure(error: unknown): string {
  return error instanceof Error && error.name === 'Error' ? error.message : connectionFailure;
}

/** Form values and the check lifecycle for the workspace, including the archived example. */
export function useCheck(wantsExample: boolean) {
  const [message, setMessage] = useState(wantsExample ? exampleMessage : '');
  const [district, setDistrict] = useState(wantsExample ? exampleDistrict : '');
  const [selected, setSelected] = useState(0);
  const [state, setState] = useState<CheckState>({ status: wantsExample ? 'checking' : 'idle' });

  useEffect(() => {
    if (!wantsExample) return;
    const controller = new AbortController();
    loadExample(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setState({ status: 'complete', result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error', message: exampleFailure });
      });
    return () => {
      controller.abort();
    };
  }, [wantsExample]);

  function reset() {
    setSelected(0);
    setState({ status: 'idle' });
  }

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setSelected(0);
    setState({ status: 'checking' });
    try {
      const result = await runCheck({ message: message.trim(), district });
      setState({ status: 'complete', result });
    } catch (error) {
      setState({ status: 'error', message: describeFailure(error) });
    }
  }

  return {
    message,
    district,
    selected,
    state,
    select: setSelected,
    editMessage: (value: string) => {
      setMessage(value);
      reset();
    },
    editDistrict: (value: string) => {
      setDistrict(value);
      reset();
    },
    submit,
  };
}
