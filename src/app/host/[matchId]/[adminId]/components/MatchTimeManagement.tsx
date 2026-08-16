import { Doc } from "db/_generated/dataModel";
import { useMutation } from "convex/react";
import { api } from "db/_generated/api";
import { useEffect, useRef, useState } from "react";
import TimeString from "@/app/components/TimeString";

export default function MatchTimeManagement({
    match,
}: {
    match: Doc<"match">;
}) {
    const startTimeMutation = useMutation(api.match.setStartTime);
    const gracePeriodLengthMutation = useMutation(
        api.match.setGracePeriodLength,
    );
    const matchStatusMutation = useMutation(
        api.match.updateMatchResponseStatus,
    );

    const [startTimeMinutesInput, setStartTimeMinutesInput] = useState<
        number | ""
    >(5);
    const [startTimeSecondsInput, setStartTimeSecondsInput] = useState<
        number | ""
    >("");

    function UpdateStartTime() {
        if (
            (startTimeMinutesInput === "" && startTimeSecondsInput === "") ||
            (startTimeMinutesInput === 0 && startTimeSecondsInput === 0)
        ) {
            startTimeMutation({ startTime: -1, matchId: match._id });
            matchStatusMutation({ status: "pending", matchId: match._id });
            return;
        }

        let totalSeconds = 0;
        if (startTimeMinutesInput !== "") {
            totalSeconds += startTimeMinutesInput * 60;
        }
        if (startTimeSecondsInput !== "") {
            totalSeconds += startTimeSecondsInput;
        }

        const newStartTime = Date.now() + totalSeconds * 1000;
        startTimeMutation({ startTime: newStartTime, matchId: match._id });
        matchStatusMutation({ status: "scheduled", matchId: match._id });
    }

    function CancelMatchCountdown() {
        startTimeMutation({ startTime: -1, matchId: match._id });
        matchStatusMutation({ status: "pending", matchId: match._id });
    }

    const [graceMinutesInput, setGraceMinutesInput] = useState<number | "">(
        match.gracePeriodLength ?? 10,
    );

    function UpdateGracePeriodLength(updatedLength: number | "") {
        const updatedGracePeriodLength =
            updatedLength === "" ? 0 : updatedLength;

        setGraceMinutesInput(updatedLength);

        gracePeriodLengthMutation({
            gracePeriodLength: updatedGracePeriodLength,
            matchId: match._id,
        });
    }

    function EndMatch() {
        matchStatusMutation({ matchId: match._id, status: "finished" });
    }

    const [timeFromStart, setTimeFromStart] = useState<number>();
    const countdownRef = useRef<NodeJS.Timeout>(undefined);

    function HandleTimeInput(e: React.InputEvent<HTMLInputElement>) {
        if (e.currentTarget.value === "") {
            return "";
        }

        const inputAsInt = parseInt(e.currentTarget.value);
        if (isNaN(inputAsInt) || inputAsInt > 59 || inputAsInt < 0) {
            return -1;
        }

        return inputAsInt;
    }

    useEffect(() => {
        if (match.startTime === -1) {
            return;
        }

        countdownRef.current = setInterval(() => {
            if (match.startTime !== undefined && match.startTime !== -1) {
                const updatedTimeFromStart = match.startTime - Date.now();

                if (updatedTimeFromStart < 0 && match.status !== "active") {
                    matchStatusMutation({
                        status: "active",
                        matchId: match._id,
                    });
                }

                setTimeFromStart(updatedTimeFromStart);
            }
        }, 100);

        return () => clearInterval(countdownRef.current);
    }, [match.startTime, match._id, matchStatusMutation, match.status]);

    return (
        <div className="w-full">
            {match.status === "finished" && (
                <div>
                    <p className="text-2xl font-bold">{"Match Finished!"}</p>
                </div>
            )}
            {match.status !== "finished" && (
                <>
                    <div>
                        {timeFromStart !== undefined &&
                            match.startTime !== -1 && (
                                <>
                                    <div className="flex flex-wrap justify-between">
                                        <p
                                            data-matchactive={
                                                match.status === "active"
                                            }
                                            className="text-2xl data-[matchactive=true]:font-bold data-[matchactive=true]:uppercase"
                                        >
                                            {match.status === "active"
                                                ? "Match started: "
                                                : "Match starts in: "}
                                            <span
                                                data-matchactive={
                                                    match.status === "active"
                                                }
                                                className="data-[matchactive=true]:before:content-['+']"
                                            >
                                                <TimeString
                                                    ms={Math.abs(timeFromStart)}
                                                />
                                            </span>
                                        </p>
                                        {match.status !== "active" && (
                                            <button
                                                className="px-2 py-1 bg-red-500 hover:underline"
                                                onClick={CancelMatchCountdown}
                                            >
                                                {"Cancel Countdown"}
                                            </button>
                                        )}
                                    </div>
                                    {timeFromStart < 0 &&
                                        Math.abs(timeFromStart) <
                                            match.gracePeriodLength *
                                                60 *
                                                1000 && (
                                            <p className="text-2xl font-bold uppercase text-amber-300">
                                                {"GRACE PERIOD: "}
                                                <span
                                                    data-matchactive={
                                                        match.status ===
                                                        "active"
                                                    }
                                                >
                                                    <TimeString
                                                        ms={Math.abs(
                                                            match.gracePeriodLength *
                                                                60 *
                                                                1000 +
                                                                timeFromStart,
                                                        )}
                                                    />
                                                </span>
                                            </p>
                                        )}
                                </>
                            )}
                        {(match.startTime === -1 ||
                            match.startTime === undefined) && (
                            <p className="text-2xl font-bold">
                                {"No match time set"}
                            </p>
                        )}
                    </div>
                    <div>
                        <p>
                            <span className="font-bold">{"Start time: "}</span>
                            <span>
                                {match.startTime === undefined ||
                                match.startTime === -1
                                    ? "Unset"
                                    : new Date(
                                          match.startTime,
                                      ).toLocaleString()}
                            </span>
                        </p>
                        <p>
                            <span className="font-bold">
                                {"Grace Period Length: "}
                            </span>
                            <span>{match.gracePeriodLength} minutes</span>
                        </p>
                    </div>
                    <div className="grid grid-cols-[1fr_auto] items-center bg-slate-700 px-2 py-2">
                        <div className="grid grid-cols-2 gap-2 sm:max-w-96">
                            <div className="flex flex-col gap-1 border-2 p-1 border-slate-600">
                                <label
                                    className="mr-[0.5ch] font-bold"
                                    htmlFor="match-start-delay"
                                >
                                    {"Start Match In:"}
                                </label>
                                <div className="flex gap-2">
                                    <div className="inline-block">
                                        <input
                                            type="text"
                                            className="inline w-[3ch] bg-slate-50 text-black text-center border-2 border-slate-600 focus:outline-1 outline-slate-50 focus:outline-double disabled:text-slate-400 disabled:cursor-not-allowed"
                                            value={startTimeMinutesInput}
                                            placeholder="00"
                                            disabled={match.status === "active"}
                                            onInput={(e) => {
                                                const updatedValue =
                                                    HandleTimeInput(e);

                                                if (updatedValue === -1) {
                                                    return;
                                                }

                                                setStartTimeMinutesInput(
                                                    updatedValue,
                                                );
                                            }}
                                        />
                                        <span className="ml-0.5 h-lh">
                                            {"m"}
                                        </span>
                                    </div>
                                    <div className="inline-block items-end">
                                        <input
                                            type="text"
                                            className="inline w-[3ch] bg-slate-50 text-black text-center border-2 border-slate-600 focus:outline-1 outline-slate-50 focus:outline-double disabled:text-slate-400 disabled:cursor-not-allowed"
                                            value={startTimeSecondsInput}
                                            placeholder="00"
                                            disabled={match.status === "active"}
                                            onInput={(e) => {
                                                const updatedValue =
                                                    HandleTimeInput(e);

                                                if (updatedValue === -1) {
                                                    return;
                                                }

                                                setStartTimeSecondsInput(
                                                    updatedValue,
                                                );
                                            }}
                                        />
                                        <span className="ml-0.5 h-lh">
                                            {"s"}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    className="mt-1 py-2 bg-slate-600 not-disabled:hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                                    disabled={
                                        (startTimeMinutesInput === "" &&
                                            startTimeSecondsInput === "") ||
                                        match.status === "active"
                                    }
                                    onClick={UpdateStartTime}
                                >
                                    {"Start Countdown"}
                                </button>
                            </div>
                            <div className="flex flex-col gap-1 border-2 p-1 border-slate-600">
                                <label
                                    data-matchstarted={
                                        match.status === "active"
                                    }
                                    className="mr-[0.5ch] font-bold"
                                    htmlFor="grace-period-length"
                                >
                                    {"Set Grace Period:"}
                                </label>
                                <div className="inline-block">
                                    <input
                                        type="text"
                                        className="inline w-[3ch] bg-slate-50 text-black text-center border-2 border-slate-600 focus:outline-1 outline-slate-50 focus:outline-double disabled:text-slate-400 disabled:cursor-not-allowed"
                                        value={graceMinutesInput}
                                        placeholder="00"
                                        disabled={match.status === "active"}
                                        onInput={(e) => {
                                            const updatedValue =
                                                HandleTimeInput(e);

                                            if (updatedValue === -1) {
                                                return;
                                            }

                                            UpdateGracePeriodLength(
                                                updatedValue,
                                            );
                                        }}
                                    />
                                    <span className="ml-0.5 h-lh">{"m"}</span>
                                </div>
                            </div>
                        </div>
                        {match.status === "active" && (
                            <div className="w-full text-right">
                                <button
                                    className="w-40 py-2 bg-red-500 font-bold hover:underline"
                                    onClick={EndMatch}
                                >
                                    {"Finish Match"}
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
