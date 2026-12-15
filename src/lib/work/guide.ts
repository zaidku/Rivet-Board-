export type GuideImage = { id: string; dataUrl: string };

export type GuideTopic = {
  id: string;
  title: string;
  body: string;
  status: "" | "started" | "done";
  images: GuideImage[];
};

export type GuideCard = {
  id: string;
  name: string;
  assigned: boolean;
  published: boolean;
  teamIds: string[];
  topics: GuideTopic[];
};

export type CoursePerson = { userId: string; name: string };

export type CourseRow = {
  userId: string;
  name: string;
  cardId: string;
  cardName: string;
  done: number;
  total: number;
  status: "needed" | "started" | "done";
};

export type CourseBoard = {
  people: CoursePerson[];
  rows: CourseRow[];
};
