export interface ITask {
    id: string;          // _id de MongoDB convertido a texto
    title: string;
    done: boolean;
    createdAt?: string;
}
