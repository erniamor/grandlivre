import { Button } from "@repo/ui";
import { useRef } from "react";
import { FormAlert } from "@/components/FormAlert";
import { TextField } from "@/components/TextField";
import { formErrors } from "@/lib/error-messages";
import { m } from "@/paraglide/messages";

/** What the sign-in email contains: a link or a one-time code. */
export type SignInMethod = "link" | "code";

interface EmailFormProps {
	onSubmit: (email: string, method: SignInMethod) => void;
	pending: boolean;
	error: unknown;
	/** Prefills the field, e.g. with the address an invitation was sent to. */
	defaultEmail?: string;
	/** The methods offered, one button each; the first one answers Enter. */
	methods?: readonly SignInMethod[];
}

const buttonLabels: Record<SignInMethod, () => string> = {
	link: m.send_link_button,
	code: m.send_code_button,
};

export function EmailForm({
	onSubmit,
	pending,
	error,
	defaultEmail,
	methods = ["link", "code"],
}: EmailFormProps) {
	const errors = error ? formErrors(error) : { fields: {} };
	// Set by the button clicked; Enter in the field clicks the first one
	const method = useRef<SignInMethod>(methods[0] ?? "link");

	return (
		<form
			noValidate
			className="grid gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(
					String(new FormData(event.currentTarget).get("email") ?? ""),
					method.current,
				);
			}}
		>
			<TextField
				label={m.email_label()}
				name="email"
				type="email"
				autoComplete="email"
				defaultValue={defaultEmail}
				required
				error={errors.fields.email}
			/>
			<FormAlert message={errors.form} />
			<div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
				{methods.map((each, index) => (
					<Button
						key={each}
						type="submit"
						variant={index === 0 ? "default" : "outline"}
						disabled={pending}
						onClick={() => {
							method.current = each;
						}}
					>
						{buttonLabels[each]()}
					</Button>
				))}
			</div>
		</form>
	);
}
