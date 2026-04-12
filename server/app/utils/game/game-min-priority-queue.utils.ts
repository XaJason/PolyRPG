import type { PriorityQueueEntry } from '@app/game/interfaces/game-min-priority-queue.interface';

export class MinPriorityQueue<TValue> {
    private readonly heap: PriorityQueueEntry<TValue>[] = [];

    get size(): number {
        return this.heap.length;
    }

    push(entry: PriorityQueueEntry<TValue>): void {
        this.heap.push(entry);
        this.bubbleUp(this.heap.length - 1);
    }

    pop(): PriorityQueueEntry<TValue> | undefined {
        if (this.heap.length === 0) {
            return undefined;
        }

        const root = this.heap[0];
        const last = this.heap.pop();
        if (this.heap.length > 0 && last) {
            this.heap[0] = last;
            this.bubbleDown(0);
        }

        return root;
    }

    private bubbleUp(startIndex: number): void {
        let childIndex = startIndex;

        while (childIndex > 0) {
            const parentIndex = Math.floor((childIndex - 1) / 2);
            if (this.heap[parentIndex].priority <= this.heap[childIndex].priority) {
                break;
            }

            this.swap(parentIndex, childIndex);
            childIndex = parentIndex;
        }
    }

    private bubbleDown(startIndex: number): void {
        let parentIndex = startIndex;

        while (true) {
            const leftChildIndex = parentIndex * 2 + 1;
            const rightChildIndex = leftChildIndex + 1;
            let nextIndex = parentIndex;

            if (leftChildIndex < this.heap.length && this.heap[leftChildIndex].priority < this.heap[nextIndex].priority) {
                nextIndex = leftChildIndex;
            }

            if (rightChildIndex < this.heap.length && this.heap[rightChildIndex].priority < this.heap[nextIndex].priority) {
                nextIndex = rightChildIndex;
            }

            if (nextIndex === parentIndex) {
                break;
            }

            this.swap(parentIndex, nextIndex);
            parentIndex = nextIndex;
        }
    }

    private swap(firstIndex: number, secondIndex: number): void {
        [this.heap[firstIndex], this.heap[secondIndex]] = [this.heap[secondIndex], this.heap[firstIndex]];
    }
}
