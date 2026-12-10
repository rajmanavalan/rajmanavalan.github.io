"use strict";

const EventTypes = Object.freeze({
    A01: "Admit Patient",
    A03: "Discharge Patient",
    A08: "Update Patient",
    A11: "Cancel Admit",
    A13: "Cancel Discharge",
    A28: "Add Person",
    A31: "Update Person"
});

function value(request, name) {
    const result = request[name];
    return result === null || result === undefined ? "" : String(result);
}

const Hl7Builder = {
    Build(request) {
        if (!Object.prototype.hasOwnProperty.call(EventTypes, value(request, "Type"))) {
            throw new Error(`Unsupported event type ${value(request, "Type")}`);
        }

        if (value(request, "Type") !== "A13") {
            throw new Error(`Event type ${value(request, "Type")} is recognised but not implemented by this demo`);
        }

        return this.BuildA13(request);
    },

    BuildA13(request) {
        const type = value(request, "Type");
        const segments = [];

        segments.push(
            `MSH|^~\\&|${value(request, "Application")}|${value(request, "Facility")}|EPR|HOSPITAL|${value(request, "RecordedDate")}||ADT^${type}|${value(request, "ControlId")}|P|2.5`
        );
        segments.push(`EVN|${type}|${value(request, "EventDate")}`);
        segments.push(
            `PID|1||${value(request, "NHSNumber")}^^^NHS^NH||${value(request, "LastName")}^${value(request, "FirstName")}^${value(request, "MiddleName")}||${value(request, "DateOfBirth")}|${value(request, "Gender")}`
        );
        segments.push(
            `PV1|1|I|${value(request, "LocationId")}^${value(request, "LocationName")}^^HOSPITAL||||||||||||||${value(request, "EpisodeId")}`
        );
        segments.push(`PV2|||${value(request, "AdmissionDate")}`);

        return segments.join("\r\n") + "\r\n";
    }
};

const Hl7Parser = {
    GetField(fields, index) {
        return fields.length > index ? fields[index] : "";
    },

    GetComponent(field, index) {
        const components = field.split("^");
        return components.length > index ? components[index] : "";
    },

    ParseMSH(fields, request) {
        request.Application = this.GetField(fields, 2);
        request.Facility = this.GetField(fields, 3);
        request.RecordedDate = this.GetField(fields, 6);
        request.ControlId = this.GetField(fields, 9);

        const trigger = this.GetComponent(this.GetField(fields, 8), 1);
        request.Type = trigger;
    },

    ParseEVN(fields, request) {
        request.EventDate = this.GetField(fields, 2);
    },

    ParsePID(fields, request) {
        const pid3 = this.GetField(fields, 3);
        request.NHSNumber = this.GetComponent(pid3, 0);

        const patientName = this.GetField(fields, 5);
        request.LastName = this.GetComponent(patientName, 0);
        request.FirstName = this.GetComponent(patientName, 1);
        request.MiddleName = this.GetComponent(patientName, 2);
        request.DateOfBirth = this.GetField(fields, 7);
        request.Gender = this.GetField(fields, 8);
    },

    ParsePV1(fields, request) {
        const location = this.GetField(fields, 3);
        request.LocationId = this.GetComponent(location, 0);
        request.LocationName = this.GetComponent(location, 1);
        request.EpisodeId = this.GetField(fields, 19);
    },

    ParsePV2(fields, request) {
        request.AdmissionDate = this.GetField(fields, 3);
    },

    Parse(hl7) {
        const request = {
            Application: "",
            Facility: "",
            ControlId: "",
            Type: "",
            SequenceId: "",
            RecordedDate: "",
            EventDate: "",
            TrustId: "",
            MergeId: "",
            NHSNumber: "",
            LastName: "",
            FirstName: "",
            MiddleName: "",
            DateOfBirth: "",
            Gender: "",
            LocationId: "",
            LocationName: "",
            EpisodeId: "",
            AdmissionDate: "",
            DischargeDate: ""
        };

        const segments = hl7.split(/\r\n|\r|\n/).filter(segment => segment.length > 0);

        for (const segment of segments) {
            const fields = segment.split("|");

            switch (fields[0]) {
                case "MSH":
                    this.ParseMSH(fields, request);
                    break;
                case "EVN":
                    this.ParseEVN(fields, request);
                    break;
                case "PID":
                    this.ParsePID(fields, request);
                    break;
                case "PV1":
                    this.ParsePV1(fields, request);
                    break;
                case "PV2":
                    this.ParsePV2(fields, request);
                    break;
            }
        }

        return request;
    }
};

const sampleRequest = {
    Application: "EPMA",
    Facility: null,
    ControlId: "1111111",
    Type: "A13",
    SequenceId: "1",
    RecordedDate: "20261206103300",
    EventDate: "20261206103300",
    TrustId: "12-12-12",
    MergeId: null,
    NHSNumber: "1234567890",
    LastName: "Wal",
    FirstName: "Malony",
    MiddleName: "M",
    DateOfBirth: "19800101",
    Gender: "M",
    LocationId: "1181",
    LocationName: "Ward 1",
    EpisodeId: "2222221",
    AdmissionDate: "20261206103300",
    DischargeDate: null
};

const jsonInput = document.getElementById("jsonval");
const resultOutput = document.getElementById("resultval");
const status = document.getElementById("status");

function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
}

function loadSample() {
    jsonInput.value = JSON.stringify(sampleRequest, null, 2);
    resultOutput.value = "";
    setStatus("Sample JSON loaded.");
}

function buildHl7() {
    try {
        const request = JSON.parse(jsonInput.value);
        resultOutput.value = Hl7Builder.Build(request);
        setStatus("HL7 message built successfully.");
    } catch (error) {
        resultOutput.value = "";
        setStatus(error instanceof Error ? error.message : "Unable to build HL7 message.", true);
    }
}

function parseHl7() {
    try {
        const request = Hl7Parser.Parse(jsonInput.value);
        resultOutput.value = JSON.stringify(request, null, 2);
        setStatus("HL7 message parsed successfully.");
    } catch (error) {
        resultOutput.value = "";
        setStatus(error instanceof Error ? error.message : "Unable to parse HL7 message.", true);
    }
}

document.getElementById("buildButton").addEventListener("click", buildHl7);
document.getElementById("parseButton").addEventListener("click", parseHl7);
document.getElementById("loadSampleButton").addEventListener("click", loadSample);

loadSample();
