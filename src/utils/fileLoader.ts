import fs from "fs";

export const loadFile = (path: string) => {

    return fs.readFileSync(path, "utf-8");

};
