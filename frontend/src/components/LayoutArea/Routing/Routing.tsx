import { Route, Routes } from "react-router-dom";
import Home from "../../PagesArea/Home/Home";

function Routing(): JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
}

export default Routing;
