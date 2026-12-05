import { useReducer, useState } from "react";
import PropTypes from "prop-types";

function reducer(state, action) {
  switch (action.type) {
    case "field": return { ...state, [action.name]: action.value };
    case "reset": return { name: "", email: "", agree: false };
    default: return state;
  }
}

// A sign-up form with a reducer, a checkbox, a select and a submit state.
export default function SignupForm({ onSubmit, plans }) {
  const [form, dispatch] = useReducer(reducer, { name: "", email: "", agree: false });
  const [plan, setPlan] = useState(plans[0]);
  const [agree, setAgree] = useState(false);
  const [sent, setSent] = useState(false);
  const valid = form.name.length > 1 && form.email.includes("@") && agree;

  const submit = async (e) => {
    e.preventDefault();
    await onSubmit({ ...form, plan });
    setSent(true);
    dispatch({ type: "reset" });
  };

  if (sent) {
    return <p className="thanks">Thanks, check your inbox!</p>;
  }

  return (
    <form className="signup" onSubmit={submit}>
      <label htmlFor="name">Name</label>
      <input id="name" value={form.name} onChange={(e) => dispatch({ type: "field", name: "name", value: e.target.value })} />
      <label htmlFor="email">Email</label>
      <input id="email" type="email" value={form.email} onChange={(e) => dispatch({ type: "field", name: "email", value: e.target.value })} />
      <select value={plan} onChange={(e) => setPlan(e.target.value)}>
        {plans.map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
      <label>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I agree
      </label>
      <button type="submit" disabled={!valid}>Sign up</button>
    </form>
  );
}

SignupForm.propTypes = { onSubmit: PropTypes.func.isRequired, plans: PropTypes.arrayOf(PropTypes.string) };
