import { useEffect, useRef, useState } from "react";
import { takeSharedStatement } from "@/features/imports/shared-statement";

/**
 * When the page was opened by sharing a statement to the app: takes the file
 * the service worker kept, once, and reads it as one chosen by hand. Tells
 * whether it was missing (the share didn't come through). An effect: the
 * file lives in the browser's cache, outside React.
 */
export function useSharedStatement(
	shared: boolean,
	onFile: (file: File) => void,
	onTaken: () => void,
): { missing: boolean } {
	const [missing, setMissing] = useState(false);
	// Taken once, even when the effect runs twice (React's strict mode)
	const started = useRef(false);
	const callbacks = useRef({ onFile, onTaken });
	callbacks.current = { onFile, onTaken };

	useEffect(() => {
		if (!shared || started.current) {
			return;
		}
		started.current = true;
		void takeSharedStatement().then((file) => {
			if (file) {
				callbacks.current.onFile(file);
			} else {
				setMissing(true);
			}
			callbacks.current.onTaken();
		});
	}, [shared]);

	return { missing };
}
