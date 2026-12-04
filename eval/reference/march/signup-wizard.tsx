export default function App() {
  let $step = 1;
  let $name = "";
  let $email = "";
  let $done = false;
  return (
    <div>
      <If when={!$done} else={<p>All done</p>}>
        <p data-testid="step">Step {$step} of 3</p>
        <Switch>
          <Match when={$step === 1}>
            <label>Name <input bind:value={$name} /></label>
            <button onClick={() => { if ($name.trim()) $step = 2; }}>Next</button>
          </Match>
          <Match when={$step === 2}>
            <label>Email <input type="email" bind:value={$email} /></label>
            <button onClick={() => ($step = 1)}>Back</button>
            <button onClick={() => { if ($email.includes("@")) $step = 3; }}>Next</button>
          </Match>
          <Match when={$step === 3}>
            <p data-testid="summary">Name: {$name.trim()}, Email: {$email.trim()}</p>
            <button onClick={() => ($step = 2)}>Back</button>
            <button onClick={() => ($done = true)}>Submit</button>
          </Match>
        </Switch>
      </If>
    </div>
  );
}
