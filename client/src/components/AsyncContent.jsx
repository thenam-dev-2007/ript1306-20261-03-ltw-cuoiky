import Spinner from "./Spinner";
import ErrorState from "./ErrorState";

const AsyncContent = ({ loading, error, isEmpty = false, onRetry, empty = null, children }) => {
  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (isEmpty) return empty;
  return typeof children === "function" ? children() : children;
};
export default AsyncContent;