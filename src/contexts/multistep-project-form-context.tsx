"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { ProjectInputData } from "../types/project-form-data";
import { ModerationLevel, ParticipationLevel, ProjectVisibility, Scope } from "../types/enums";


export type TaskFilesMap = {
    [taskId: string]: File[];
};
// Default values for the form
const defaultFormData: ProjectInputData = {
    name: "",
    shortDescription: "",
    longDescription: "",
    domain: "",
    scope: Scope.GLOBAL,
    visibility: ProjectVisibility.PUBLIC,
    participationLevel: ParticipationLevel.OPEN,
    moderationLevel: ModerationLevel.NONE,
    tasks: [],
};

// Create context with TypeScript
const MultistepProjectFormContext = createContext<{
    data: ProjectInputData;
    updateData: (newData: Partial<ProjectInputData>) => void;
    resetForm: () => void;
    currentStep: number;
    setCurrentStep: (step: number) => void;
    completedSteps: number;
    setCompletedSteps: (steps: number) => void;
    files: TaskFilesMap;
    setFiles: (files: TaskFilesMap) => void;
}>({
    data: defaultFormData,
    currentStep: 1,
    completedSteps: 0,
    updateData: () => { },
    resetForm: () => { },
    setCurrentStep: () => { },
    setCompletedSteps: () => { },
    files: {},
    setFiles: () => { },
});

const DATA_STORAGE_KEY = "multistep_project_form_data";
const COMPLETED_STEPS_STORAGE_KEY = "multistep_project_form_completed_steps";
const CURRENT_STEP_STORAGE_KEY = "multistep_project_form_current_step";

// Provider component
export function MultistepProjectFormProvider({ children }: { children: ReactNode }) {
    const [data, setData] = useState<ProjectInputData>(defaultFormData);
    const [currentStep, setCurrentStep] = useState(1);
    const [completedSteps, setCompletedSteps] = useState(0);
    const [files, setFiles] = useState<TaskFilesMap>({});
    const [isRestored, setIsRestored] = useState(false);

    // Restore saved progress on the client only (sessionStorage is not available during server rendering)
    useEffect(() => {
        queueMicrotask(() => {
            const savedData = sessionStorage.getItem(DATA_STORAGE_KEY);
            if (savedData) setData(JSON.parse(savedData));
            setCurrentStep(Number(sessionStorage.getItem(CURRENT_STEP_STORAGE_KEY) ?? "1"));
            setCompletedSteps(Number(sessionStorage.getItem(COMPLETED_STEPS_STORAGE_KEY) ?? "0"));
            setIsRestored(true);
        });
    }, []);

    // Update sessionStorage whenever data changes (only after restoring, so the defaults don't overwrite saved progress)
    useEffect(() => {
        if (isRestored) sessionStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
    }, [data, isRestored]);

    useEffect(() => {
        if (isRestored) sessionStorage.setItem(CURRENT_STEP_STORAGE_KEY, JSON.stringify(currentStep));
    }, [currentStep, isRestored]);

    useEffect(() => {
        if (isRestored) sessionStorage.setItem(COMPLETED_STEPS_STORAGE_KEY, JSON.stringify(completedSteps));
    }, [completedSteps, isRestored]);

    // Function to update the form data
    const updateData = (newData: Partial<ProjectInputData>) => {
        setData((prev) => ({ ...prev, ...newData }));
    };

    // Function to reset the form
    const resetForm = () => {
        setData(defaultFormData);
        setCurrentStep(1);
        setCompletedSteps(0);
        sessionStorage.removeItem(DATA_STORAGE_KEY);
        sessionStorage.removeItem(CURRENT_STEP_STORAGE_KEY);
        sessionStorage.removeItem(COMPLETED_STEPS_STORAGE_KEY);
    };

    return (
        <MultistepProjectFormContext.Provider value={{ data, updateData, resetForm, currentStep, setCurrentStep, completedSteps, setCompletedSteps, files, setFiles }}>
            {/* The step forms read their default values once, so they must not mount before the saved data is restored */}
            {isRestored && children}
        </MultistepProjectFormContext.Provider>
    );
}

// Custom hook to use the context
export function useMultistepProjectForm() {
    return useContext(MultistepProjectFormContext);
}