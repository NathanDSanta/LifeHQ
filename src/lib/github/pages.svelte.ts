/** A list read a page at a time, as GitHub gives it. */
export class Pages<T> {
  items = $state<T[]>([]);
  busy = $state(true);
  error = $state("");
  more = $state(false);
  private page = 0;

  constructor(
    private read: (page: number) => Promise<T[]>,
    private size = 50,
    private keep: (item: T) => boolean = () => true,
  ) {
    void this.next();
  }

  next = async () => {
    this.busy = true;
    try {
      const found = await this.read(++this.page);
      this.items = [...this.items, ...found.filter(this.keep)];
      this.more = found.length === this.size;
      this.error = "";
    } catch (error) {
      this.page--;
      this.error = String(error);
    } finally {
      this.busy = false;
    }
  };
}
