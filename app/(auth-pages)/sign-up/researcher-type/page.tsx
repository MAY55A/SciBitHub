"use client";

import { useRouter } from "next/navigation";
import { useMultistepSignupFormContext } from "../../../../src/contexts/multistep-signup-form-context";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserInputData, userInputDataSchema } from "@/src/types/user-form-data";
import { motion } from "framer-motion";
import { Button } from "@/src/components/ui/button";
import Card from "@/src/components/ui/motion-card";
import { Building, GraduationCap, User } from "lucide-react";
import { ResearcherType } from "@/src/types/enums";


export default function ResearcherTypeSelection() {
    const router = useRouter();
    const { formData, updateFormData } = useMultistepSignupFormContext();
    const form = useForm({
        resolver: zodResolver(userInputDataSchema.pick({ researcherType: true })),
        defaultValues: { researcherType: formData.researcherType },
    });
    const { setValue, control, handleSubmit } = form;
    const selectedType = useWatch({
        control,
        name: "researcherType",
        defaultValue: formData.researcherType,
    });

    const handleSelectType = (researcherType: ResearcherType) => {
        setValue("researcherType", researcherType);
    };

    const onSubmit = (data: Partial<UserInputData>) => {
        updateFormData(data);
        router.push("/sign-up/fields-of-interest");
    };

    return (
        <motion.form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col items-center gap-10"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
        >
            <h2 className="text-xl font-semibold">Choose Your Research Style</h2>

            <div className="grid grid-rows-2 grid-cols-2 gap-4 [&>*:nth-child(3)]:col-span-2 [&>*:nth-child(3)]:place-self-center">
                <Card
                    title="Casual"
                    content="Start a research project as an individual, just for fun or curiosity."
                    icon={User}
                    isSelected={selectedType === "casual"}
                    onClick={() => handleSelectType(ResearcherType.CASUAL)}
                />
                <Card
                    title="Academic"
                    content="Conduct research for studies, as a student, or as a professional researcher."
                    icon={GraduationCap}
                    isSelected={selectedType === "academic"}
                    onClick={() => handleSelectType(ResearcherType.ACADEMIC)}
                />
                <Card
                    title="Organisation"
                    content="Create and manage research projects as an organization or institution."
                    icon={Building}
                    isSelected={selectedType === "organization"}
                    onClick={() => handleSelectType(ResearcherType.ORGANIZATION)}
                />
            </div>

            <div className="flex gap-4 w-full max-w-md">
                {/* Go Back Button */}
                <Button variant={"secondary"} type="button" className="w-full" onClick={() => router.push("/sign-up/role")}>
                    Go Back
                </Button>
                {/* Continue Button (Disabled if no type is selected) */}
                <Button
                    className="w-full"
                    type="submit"
                    disabled={!selectedType}
                >
                    Continue
                </Button>
            </div>
        </motion.form>
    );
}