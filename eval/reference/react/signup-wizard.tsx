import { useState, type FormEvent } from "react";

export default function App() {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  if (done) return <p>All done</p>;

  function next(e: FormEvent) {
    e.preventDefault();
    if (step === 1 && name.trim()) setStep(2);
    else if (step === 2 && email.includes("@")) setStep(3);
    else if (step === 3) setDone(true);
  }

  return (
    <form onSubmit={next} noValidate>
      <p data-testid="step">Step {step} of 3</p>
      {step === 1 && (
        <>
          <label htmlFor="name">Name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit">Next</button>
        </>
      )}
      {step === 2 && (
        <>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="button" onClick={() => setStep(1)}>Back</button>
          <button type="submit">Next</button>
        </>
      )}
      {step === 3 && (
        <>
          <p data-testid="summary">Name: {name.trim()}, Email: {email}</p>
          <button type="button" onClick={() => setStep(2)}>Back</button>
          <button type="submit">Submit</button>
        </>
      )}
    </form>
  );
}
